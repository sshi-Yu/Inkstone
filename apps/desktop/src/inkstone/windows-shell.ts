/** Windows integrations owned by the Inkstone desktop shell. */
import { join } from 'node:path'
import { app, ipcMain, nativeTheme, type BrowserWindow, type IpcMainEvent, type MenuItemConstructorOptions } from 'electron'
import { DESKTOP_IPC, SCHEME } from '../ipc.ts'
import { WINDOWS_DEV_ICON } from '../windows-layout.ts'

/**
 * Set the unpackaged taskbar identity before Electron creates its first window.
 * @returns The multi-size icon for the tray and quit prompt.
 */
export function installWindowsIdentity(): string {
  if (app.isPackaged) return join(process.resourcesPath, 'tray.ico')
  const icon = join(app.getAppPath(), WINDOWS_DEV_ICON)
  app.setAppUserModelId('Inkstone.Development')
  app.on('browser-window-created', (_event, window) => { window.setIcon(icon) })
  return icon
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
