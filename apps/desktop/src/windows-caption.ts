/** Windows window control capsule in the isolated preload world. */
import { ipcRenderer } from 'electron'
import { DESKTOP_IPC } from './ipc.ts'
import { resolveDesktopLocale } from './locale.ts'

const MINIMIZE_ICON = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M1.5 5h7"/></svg>'
const MAXIMIZE_ICON = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.1"><rect x="1.6" y="1.6" width="6.8" height="6.8" rx="1.2"/></svg>'
const RESTORE_ICON = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.05"><rect x="1.5" y="3" width="5.5" height="5.5" rx="1"/><path d="M3.2 3V2.2a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1v3.6a1 1 0 0 1-1 1H7"/></svg>'
const CLOSE_ICON = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M2 2l6 6M8 2l-6 6"/></svg>'

/** Mount the grouped minimize, maximize/restore, and close capsule for the Windows main window. */
export function installWindowsCaption(): void {
  const root = document.documentElement
  const host = document.createElement('div')
  host.dataset.windowControls = ''
  const shadow = host.attachShadow({ mode: 'open' })
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`
    :host {
      position: fixed;
      top: max(0px, calc((var(--dsh-windows-titlebar-height, 40px) - 28px) / 2));
      right: var(--dsh-windows-controls-inset, 6px);
      width: var(--dsh-windows-controls-size, 92px);
      z-index: 1100;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 1px;
      height: 28px;
      padding: 0 3px;
      box-sizing: border-box;
      border: 0.5px solid var(--dsw-alias-border-l2, rgba(30, 37, 33, 0.1));
      border-radius: 8px;
      background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fafaf7) 82%, transparent);
      backdrop-filter: blur(8px);
      box-shadow:
        inset 0 0.5px 0 color-mix(in srgb, var(--dsw-alias-bg-layer-2, #ffffff) 68%, transparent),
        0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary, #1e2521) 4%, transparent);
      -webkit-app-region: no-drag;
      transition: background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
    }
    :host:hover {
      background: var(--dsw-alias-bg-layer-1, #fafaf7);
      border-color: var(--dsw-alias-border-l3, rgba(30, 37, 33, 0.14));
    }
    :host-context(html[data-fullscreen]) { display: none; }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 22px;
      padding: 0;
      border: 0;
      border-radius: 5px;
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #6f7872);
      cursor: default;
      transition:
        background-color 130ms ease,
        color 130ms ease,
        transform 120ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    button:active {
      transform: scale(0.9);
    }
    button:hover {
      background: var(--dsw-alias-interactive-bg-hover, rgba(30, 37, 33, 0.06));
      color: var(--dsw-alias-label-primary, #1e2521);
    }
    button:last-child:hover {
      background: #c42b1c;
      color: #ffffff;
    }
    @media (prefers-reduced-motion: reduce) {
      :host, button { transition: none; }
      button:active { transform: none; }
    }
    button:focus-visible {
      outline: 2px solid var(--dsw-alias-state-business-primary, #b3422b);
      outline-offset: -2px;
    }
    :host-context(html[data-input-modality='pointer']) button:focus-visible {
      outline-color: transparent;
    }
  `)
  shadow.adoptedStyleSheets = [sheet]
  const button = (markup: string, action: 'minimize' | 'maximize' | 'close'): HTMLButtonElement => {
    const control = document.createElement('button')
    control.type = 'button'
    control.innerHTML = markup
    control.onmousedown = (event) => { event.preventDefault() }
    control.onclick = () => { ipcRenderer.send(DESKTOP_IPC.windowsCaption, action) }
    shadow.append(control)
    return control
  }
  const minimize = button(MINIMIZE_ICON, 'minimize')
  const maximize = button(MAXIMIZE_ICON, 'maximize')
  const close = button(CLOSE_ICON, 'close')
  const label = (): void => {
    const { messages } = resolveDesktopLocale(root.lang)
    minimize.title = messages.minimizeWindow
    maximize.title = messages.toggleMaximize
    close.title = messages.closeWindow
    for (const control of shadow.querySelectorAll('button')) control.setAttribute('aria-label', control.title)
  }
  label()
  const observer = new MutationObserver(label)
  observer.observe(root, { attributes: true, attributeFilter: ['lang'] })
  const targets = '[data-sidebar-right-expand], [data-dockkit-strip-chrome]'
  let pending = 0
  let watched = new Set<Element>()
  let previousFrame: HTMLElement | null = null
  const sync = (): void => {
    pending = 0
    const visibleRows = new Set<Element>()
    const frame = document.querySelector<HTMLElement>('[data-windows-caption]')
    if (previousFrame !== frame) previousFrame?.removeAttribute('data-preview-strip-reflow')
    previousFrame = frame
    const preview = frame?.dataset.windowsCaption === 'preview'
    const selector = preview ? '[data-dockkit-strip-chrome]' : '[data-sidebar-right-expand]:not(:disabled)'
    let fused = false
    let reflow = false
    if (frame !== null && !root.hasAttribute('data-fullscreen')) {
      for (const control of frame.querySelectorAll<HTMLElement>(selector)) {
        if (control.closest('[hidden], [aria-hidden="true"]') !== null) continue
        const row = control.closest('header, [data-dockkit-strip]') ?? control
        visibleRows.add(row)
        if (control.getBoundingClientRect().width <= 0) continue
        reflow = getComputedStyle(control).getPropertyValue('--dsh-caption-detached').trim() === '1'
        fused = !reflow
        break
      }
    }
    for (const row of watched) {
      if (!visibleRows.has(row)) sizes.unobserve(row)
    }
    for (const row of visibleRows) {
      if (!watched.has(row)) sizes.observe(row, { box: 'border-box' })
    }
    watched = visibleRows
    frame?.toggleAttribute('data-preview-strip-reflow', preview && reflow)
    host.toggleAttribute('data-fused-left', fused)
  }
  const schedule = (): void => {
    if (pending === 0) pending = requestAnimationFrame(sync)
  }
  const sizes = new ResizeObserver(schedule)
  const includesControl = (node: Node): boolean => node instanceof Element
    && (node.matches(targets) || node.querySelector(targets) !== null)
  const changes = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.attributeName !== 'disabled' || (record.target instanceof Element && record.target.matches(targets))) schedule()
      } else if ([...record.removedNodes, ...record.addedNodes].some(includesControl)) schedule()
    }
  })
  changes.observe(root, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['data-windows-caption', 'data-fullscreen', 'data-sidebar-collapsed', 'data-rightbar-fullscreen', 'data-sidebar-right-open', 'disabled'],
  })
  const onMaximized = (_event: Electron.IpcRendererEvent, maximized: boolean): void => {
    host.toggleAttribute('data-maximized', maximized)
    maximize.innerHTML = maximized ? RESTORE_ICON : MAXIMIZE_ICON
  }
  ipcRenderer.on(DESKTOP_IPC.windowsMaximized, onMaximized)
  document.body.append(host)
  sync()
  window.addEventListener('pagehide', () => {
    ipcRenderer.off(DESKTOP_IPC.windowsMaximized, onMaximized)
    observer.disconnect()
    changes.disconnect()
    sizes.disconnect()
    watched.clear()
    if (pending !== 0) cancelAnimationFrame(pending)
    previousFrame?.removeAttribute('data-preview-strip-reflow')
    host.remove()
  }, { once: true })
}
