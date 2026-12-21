// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DESKTOP_IPC } from '../src/ipc.ts'
import { WINDOWS_DEV_MENU } from '../src/windows-layout.ts'
import { installWorkspaceCaption } from '../src/preload-caption.ts'

const send = vi.hoisted(() => vi.fn())
const listen = vi.hoisted(() => vi.fn<(channel: string, handler: (event: object, value: boolean) => void) => void>())
const off = vi.hoisted(() => vi.fn())
const invoke = vi.hoisted(() => vi.fn())
vi.mock('electron', () => ({ ipcRenderer: { send, invoke, on: listen, off } }))
const linuxControls = vi.hoisted(() => vi.fn())
vi.mock('../src/linux-caption.ts', () => ({ installLinuxCaption: linuxControls }))

let resized: () => void
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resized = callback }
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  window.dispatchEvent(new Event('pagehide'))
  document.documentElement.removeAttribute('data-windows-titlebar')
  document.documentElement.removeAttribute('data-windows-dev-menu')
  document.documentElement.style.removeProperty('--dsh-windows-titlebar-height')
  document.documentElement.lang = 'en'
  document.body.removeAttribute('data-ds-dark-theme')
  vi.restoreAllMocks()
  send.mockClear()
  listen.mockClear()
  off.mockClear()
  invoke.mockReset()
  linuxControls.mockClear()
  document.body.replaceChildren()
})

it.each(['darwin'] as const)('does not install Windows controls on %s', (platform) => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue(platform)
  installWorkspaceCaption()
  expect(document.documentElement.hasAttribute('data-windows-titlebar')).toBe(false)
  expect(send).not.toHaveBeenCalled()
})

it('shares the workspace menu on Linux without sending native overlay colors', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('linux')
  const seat = document.createElement('div')
  seat.dataset.shellOverlay = ''
  document.body.append(seat)
  document.documentElement.lang = 'en'
  installWorkspaceCaption()
  const labels = (): string[] => Array.from(document.querySelector('[data-windows-menu]')!.shadowRoot!.querySelectorAll('button'), button => button.textContent)
  expect(labels()).toEqual(['Application', 'Edit'])
  expect(linuxControls).toHaveBeenCalledOnce()
  expect(invoke).not.toHaveBeenCalled()
  document.documentElement.lang = 'zh-CN'
  await vi.waitFor(() => { expect(labels()).toEqual(['应用', '编辑']) })
  expect(send).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('pagehide'))
  expect(document.querySelector('[data-windows-menu]')).toBeNull()
})

it('opens the application menu from the Windows brand button only in development', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  const brand = document.createElement('button')
  brand.dataset.sidebarBrand = ''
  brand.getBoundingClientRect = () => ({
    top: 10, left: 14, right: 120, bottom: 42, width: 106, height: 32, x: 14, y: 10, toJSON: () => ({}),
  })
  const innerClick = vi.fn()
  brand.addEventListener('click', innerClick)
  document.body.append(brand)
  vi.spyOn(process, 'argv', 'get').mockReturnValue([WINDOWS_DEV_MENU])
  invoke.mockResolvedValue(undefined)
  installWorkspaceCaption()
  await vi.waitFor(() => {
    expect(document.documentElement.hasAttribute('data-windows-dev-menu')).toBe(true)
  })
  expect(document.querySelector('[data-window-controls]')).not.toBeNull()
  expect(document.querySelector('[data-windows-menu]')).toBeNull()
  brand.click()
  await Promise.resolve()
  expect(invoke).toHaveBeenCalledWith(DESKTOP_IPC.windowsMenu, 'application', 14, 46)
  expect(innerClick).not.toHaveBeenCalled()
  brand.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  await vi.waitFor(() => { expect(invoke).toHaveBeenCalledTimes(2) })
  const copy = document.createElement('span')
  copy.dataset.copyVersion = ''
  brand.append(copy)
  copy.click()
  expect(innerClick).toHaveBeenCalledOnce()
  window.dispatchEvent(new Event('pagehide'))
  expect(document.querySelector('[data-window-controls]')).toBeNull()
  expect(document.documentElement.hasAttribute('data-windows-dev-menu')).toBe(false)
})

it('keeps the Windows brand menu disabled in packaged production builds', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  const brand = document.createElement('button')
  brand.dataset.sidebarBrand = ''
  const innerClick = vi.fn()
  brand.addEventListener('click', innerClick)
  document.body.append(brand)
  installWorkspaceCaption()
  expect(invoke).not.toHaveBeenCalled()
  expect(document.documentElement.hasAttribute('data-windows-dev-menu')).toBe(false)
  brand.click()
  expect(innerClick).toHaveBeenCalledOnce()
})

it('localizes Windows caption buttons, toggles restore and detaches the IPC listener', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  installWorkspaceCaption()
  const host = document.querySelector('[data-window-controls]')!
  const controls = [...host.shadowRoot!.querySelectorAll('button')]
  for (const control of controls) control.click()
  expect(send.mock.calls).toEqual(['minimize', 'maximize', 'close'].map(action => [DESKTOP_IPC.windowsCaption, action]))
  const maximize = controls[1]!
  const icon = maximize.innerHTML
  const title = maximize.title
  const handler = listen.mock.calls.find(([channel]) => channel === DESKTOP_IPC.windowsMaximized)![1]
  handler({}, true)
  expect(maximize.innerHTML).not.toBe(icon)
  handler({}, false)
  expect(maximize.innerHTML).toBe(icon)
  document.documentElement.lang = 'zh-CN'
  await vi.waitFor(() => { expect(maximize.title).not.toBe(title) })
  expect(maximize.getAttribute('aria-label')).toBe(maximize.title)
  window.dispatchEvent(new Event('pagehide'))
  expect(off).toHaveBeenCalledWith(DESKTOP_IPC.windowsMaximized, handler)
  expect(host.isConnected).toBe(false)
})

it('fuses the Windows caption capsule using visible controls and synchronizes narrow split reflow', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
  const frame = document.createElement('div')
  frame.dataset.windowsCaption = 'chat'
  const hiddenExpand = document.createElement('button')
  hiddenExpand.dataset.sidebarRightExpand = ''
  const expand = document.createElement('button')
  expand.dataset.sidebarRightExpand = ''
  vi.spyOn(expand, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 8, 24, 22))
  frame.append(hiddenExpand, expand)
  document.body.append(frame)
  installWorkspaceCaption()
  const controls = document.querySelector('[data-window-controls]')!
  await vi.waitFor(() => { expect(controls.hasAttribute('data-fused-left')).toBe(true) })

  vi.mocked(expand.getBoundingClientRect).mockClear()
  const message = document.createElement('p')
  frame.append(message)
  message.textContent = 'stream'
  message.style.color = 'red'
  await new Promise<void>((resolve) => { requestAnimationFrame(() => { resolve() }) })
  expect(expand.getBoundingClientRect).not.toHaveBeenCalled()

  const pane = document.createElement('div')
  pane.dataset.dockkitHost = 'dock'
  const chrome = document.createElement('div')
  chrome.dataset.dockkitStripChrome = ''
  vi.spyOn(chrome, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 6, 52, 28))
  pane.append(chrome)
  frame.dataset.windowsCaption = 'preview'
  hiddenExpand.remove()
  expand.remove()
  frame.append(pane)
  await vi.waitFor(() => {
    expect(controls.hasAttribute('data-fused-left')).toBe(true)
    expect(frame.hasAttribute('data-preview-strip-reflow')).toBe(false)
  })

  chrome.style.setProperty('--dsh-caption-detached', '1')
  resized()
  await vi.waitFor(() => {
    expect(controls.hasAttribute('data-fused-left')).toBe(false)
    expect(frame.hasAttribute('data-preview-strip-reflow')).toBe(true)
  })
  chrome.style.removeProperty('--dsh-caption-detached')
  resized()
  await vi.waitFor(() => {
    expect(controls.hasAttribute('data-fused-left')).toBe(true)
    expect(frame.hasAttribute('data-preview-strip-reflow')).toBe(false)
  })
  document.documentElement.dataset.fullscreen = ''
  try {
    await vi.waitFor(() => { expect(controls.hasAttribute('data-fused-left')).toBe(false) })
  } finally {
    delete document.documentElement.dataset.fullscreen
  }
})
