/** Windows integrations owned by the Inkstone desktop shell. */
import { join, resolve } from 'node:path'
import { app, BrowserWindow, ipcMain, nativeTheme, type IpcMainEvent, type MenuItemConstructorOptions } from 'electron'
import { DESKTOP_IPC, SCHEME } from '../ipc.ts'
import { WINDOWS_DEV_ICON } from '../windows-layout.ts'
import { INKSTONE_PREVIEW_ID } from './preview.ts'

/**
 * Set the window icon before first show. Installed shortcuts use the executable's embedded seal.
 * @param product - Current localized name for the taskbar relaunch action.
 * @param independent - Relaunch the isolated preview instead of the checkout profile.
 * @returns The tray icon and an updater for existing window labels.
 */
export function installWindowsIdentity(product: () => string, independent: boolean) {
  const icon = app.isPackaged ? join(process.resourcesPath, 'tray.ico') : join(app.getAppPath(), WINDOWS_DEV_ICON)
  const appId = independent ? INKSTONE_PREVIEW_ID : 'Inkstone.Development'
  if (!app.isPackaged || independent) app.setAppUserModelId(appId)
  const applyDetails = (window: BrowserWindow): void => {
    const launcher = resolve(app.getAppPath(), 'scripts', 'start-inkstone.ps1')
    window.setAppDetails({
      appId, appIconPath: icon, appIconIndex: 0, relaunchDisplayName: product(),
      relaunchCommand: `powershell.exe -NoProfile -WindowStyle Hidden -File "${launcher}"${independent ? ' -Independent' : ''}`,
    })
  }
  app.on('browser-window-created', (_event, window) => {
    window.setIcon(icon)
    if (!app.isPackaged) applyDetails(window)
  })
  return { icon, relabel(): void {
    if (!app.isPackaged) BrowserWindow.getAllWindows().forEach(applyDetails)
  } }
}

/**
 * Bind caption actions to the current workspace's main frame until the window closes.
 * @param window - The primary Windows workspace.
 * @param background - Opaque fill for the current system appearance.
 */
export function bindWindowsCaption(window: BrowserWindow, background: () => string): void {
  const updateBackground = (): void => {
    if (!window.isDestroyed()) window.setBackgroundColor(background())
  }
  const onCaption = (event: IpcMainEvent, action: unknown): void => {
    if (window.isDestroyed() || event.sender !== window.webContents
      || event.senderFrame !== window.webContents.mainFrame
      || !event.senderFrame.url.startsWith(`${SCHEME}://app/`)) return
    if (action === 'minimize') window.minimize()
    else if (action === 'maximize') {
      if (window.isMaximized()) window.unmaximize()
      else window.maximize()
    } else if (action === 'close') window.close()
  }
  nativeTheme.on('updated', updateBackground)
  ipcMain.on(DESKTOP_IPC.windowsCaption, onCaption)
  window.once('closed', () => {
    nativeTheme.removeListener('updated', updateBackground)
    ipcMain.removeListener(DESKTOP_IPC.windowsCaption, onCaption)
  })
}

interface TrayTarget {
  focus(): void
  workspace(): BrowserWindow | undefined
  blocked(window: BrowserWindow): boolean
  mandatory(): boolean
  quitting(): boolean
}

/**
 * Windows tray clicks have no focused page. Resolve the current window again on each click.
 * @param target - Live window and update state from the main process.
 * @returns Commands for shell dialogs and workspace actions, including the hidden reload shortcut.
 */
export function windowsTrayCommands(target: TrayTarget) {
  const dialog = (label: string, open: () => void, allowMandatory = false): MenuItemConstructorOptions => ({
    label,
    enabled: allowMandatory || !target.mandatory(),
    click: () => {
      if (target.quitting()) return
      target.focus()
      if (allowMandatory || !target.mandatory()) open()
    },
  })
  const page = (label: string, action: 'reload' | 'toggleDevTools'): MenuItemConstructorOptions => ({
    label,
    enabled: target.workspace() !== undefined && !target.mandatory(),
    click: () => {
      if (target.quitting() || target.mandatory() || !target.workspace()) return
      target.focus()
      const window = target.workspace()
      if (!window || window.isDestroyed() || !window.isEnabled() || target.blocked(window)) return
      window.webContents[action]()
    },
  })
  return { dialog, page }
}
