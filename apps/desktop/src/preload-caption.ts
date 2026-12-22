/** Workspace caption layout for Windows and Linux. */
import { WINDOWS_TITLEBAR_HEIGHT } from './windows-layout.ts'
import { installLinuxCaption } from './linux-caption.ts'
import { installWindowsCaption } from './windows-caption.ts'
import { installCaptionMenu } from './preload-menu.ts'

/** Install platform window controls and the Linux caption menu. */
export function installWorkspaceCaption(): void {
  if (process.platform !== 'win32' && process.platform !== 'linux') return
  const mark = (): void => {
    const root = document.documentElement
    root.dataset.windowsTitlebar = ''
    root.style.setProperty('--dsh-windows-titlebar-height', `${WINDOWS_TITLEBAR_HEIGHT}px`)
  }
  // The root can be absent before the HTML parser creates it.
  if ((document.documentElement as HTMLElement | null) !== null) mark()
  const install = (): void => {
    mark()
    if (process.platform === 'win32') {
      installWindowsCaption()
      return
    }
    const menu = installCaptionMenu()
    const language = new MutationObserver(() => { menu.update() })
    language.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
    window.addEventListener('pagehide', () => {
      language.disconnect()
      menu.dispose()
    }, { once: true })
    installLinuxCaption()
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', install, { once: true })
  else install()
}
