/** Workspace caption layout and menus for Windows and Linux. */
import { ipcRenderer } from 'electron'
import { DESKTOP_IPC } from './ipc.ts'
import { WINDOWS_DEV_MENU, WINDOWS_TITLEBAR_HEIGHT } from './windows-layout.ts'
import { installLinuxCaption } from './linux-caption.ts'
import { installWindowsCaption } from './windows-caption.ts'
import { installCaptionMenu } from './preload-menu.ts'

/** Bind the Windows Inkstone brand button to the native application menu. */
function installWindowsBrandMenu(): () => void {
  const open = async (trigger: HTMLElement): Promise<void> => {
    if (trigger.getAttribute('aria-expanded') === 'true') return
    const rect = trigger.getBoundingClientRect()
    trigger.setAttribute('aria-expanded', 'true')
    try {
      await ipcRenderer.invoke(DESKTOP_IPC.windowsMenu, 'application', rect.left, rect.bottom + 4)
    } catch (error) {
      console.error('Desktop brand menu failed', error)
    } finally {
      trigger.removeAttribute('aria-expanded')
    }
  }
  const activate = (event: MouseEvent | KeyboardEvent): void => {
    if (event instanceof KeyboardEvent && event.key !== 'ArrowDown') return
    if (!(event.target instanceof Element) || event.target.closest('[data-copy-version]') !== null) return
    const trigger = event.target.closest<HTMLButtonElement>('button[data-sidebar-brand]')
    if (trigger === null) return
    event.preventDefault()
    event.stopPropagation()
    void open(trigger)
  }
  document.addEventListener('click', activate, true)
  document.addEventListener('keydown', activate, true)
  return () => {
    document.removeEventListener('click', activate, true)
    document.removeEventListener('keydown', activate, true)
  }
}

/** Share the workspace menu, caption geometry, and grouped window controls on Windows and Linux. */
export function installWorkspaceCaption(): void {
  if (process.platform !== 'win32' && process.platform !== 'linux') return
  const mark = (): void => {
    const root = document.documentElement
    root.dataset.windowsTitlebar = ''
    if (process.platform === 'win32' && process.argv.includes(WINDOWS_DEV_MENU)) root.dataset.windowsDevMenu = ''
    root.style.setProperty('--dsh-windows-titlebar-height', `${WINDOWS_TITLEBAR_HEIGHT}px`)
  }
  // The root can be absent before the HTML parser creates it.
  if ((document.documentElement as HTMLElement | null) !== null) mark()
  const install = (): void => {
    mark()
    if (process.platform === 'linux') {
      const menu = installCaptionMenu()
      const language = new MutationObserver(() => { menu.update() })
      language.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
      window.addEventListener('pagehide', () => {
        language.disconnect()
        menu.dispose()
      }, { once: true })
      installLinuxCaption()
      return
    }
    installWindowsCaption()
    if (!document.documentElement.hasAttribute('data-windows-dev-menu')) return
    const disposeBrandMenu = installWindowsBrandMenu()
    window.addEventListener('pagehide', () => {
      disposeBrandMenu()
      delete document.documentElement.dataset.windowsDevMenu
    }, { once: true })
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', install, { once: true })
  else install()
}
