// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BootPage } from '../src/boot-page.ts'

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
  document.title = ''
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function mount() {
  const el = document.createElement('div')
  document.body.append(el)
  return { el, page: new BootPage(el) }
}

function pacedBoot() {
  vi.useFakeTimers()
  const media = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => media)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const { el, page } = mount()
  const stage = el.querySelector<HTMLElement>('[role="progressbar"]')!
  page.setTotal(10)
  for (let index = 0; index < 5; index++) page.setState(String(index), 'active')
  return { el, page, stage, media }
}

describe('BootPage', () => {
  it.each([
    ['en-US', 'zh', 'Inkstone', '砚台', '正在加载插件…'],
    ['zh-CN', 'en', 'Inkstone', 'Inkstone', 'Loading plugins…'],
    ['zh-Hant', 'invalid', 'Inkstone', '砚台', '正在加载插件…'],
    ['zh-CN', 'zh', 'Private workspace', 'Private workspace', '正在加载插件…'],
  ])('shows the startup brand for %s with saved language %s and build %s', (browser, saved, title, expected, loading) => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(browser)
    localStorage.setItem(`dsh.boot.language:${location.pathname}`, saved)
    document.title = title
    const { el, page } = mount()
    expect(document.title).toBe(expected)
    expect(el.querySelector('[data-startup-title]')?.textContent).toBe(expected)
    expect(el.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe(loading)
    page.dispose()
  })

  it('draws the loading skeleton before any plugin state arrives', () => {
    const { el } = mount()
    expect(el.firstElementChild?.getAttribute('data-dsh-boot')).toBe('')
    expect(el.textContent).toContain('HARNESS')
    expect(el.textContent).toContain('Loading plugins…')
    expect(el.querySelector('[role="progressbar"]')?.hasAttribute('aria-valuenow')).toBe(false)
    expect(el.querySelector('details')).toBeNull()
  })

  it('uses the browser language before the locale service is available', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('zh-CN')
    const { el, page } = mount()
    expect(el.querySelector('[role="progressbar"]')?.getAttribute('aria-label')).toBe('正在加载插件…')
    page.fail('example')
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('插件加载失败')
  })

  it('moves one ferry on first activation only and retains progress across reloads', () => {
    document.title = 'Inkstone'
    const { el, page } = mount()
    page.setTotal(2)
    expect(el.textContent).toContain('Inkstone')
    expect(el.textContent).toContain('0 / 2')
    const stage = el.querySelector<HTMLElement>('[role="progressbar"]')!
    expect(stage.getAttribute('aria-valuemax')).toBe('2')
    expect(stage.getAttribute('aria-valuenow')).toBe('0')
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('0')
    page.setState('a', 'active')
    page.setState('a', 'unloading')
    page.setState('a', 'active')
    expect(el.textContent).toContain('1 / 2')
    expect(el.querySelector('[data-dsh-boot]')?.hasAttribute('style')).toBe(false)
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('0.5')
    page.setState('b', 'loading')
    expect(stage.getAttribute('aria-valuenow')).toBe('1')
    page.setState('b', 'active')
    expect(el.textContent).toContain('2 / 2')
    expect(stage.getAttribute('aria-valuenow')).toBe('2')
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('1')
    expect(el.querySelector('[data-startup-scene]')).toBe(stage)
    expect(el.textContent).toContain('Loading plugins…')
    expect(el.textContent).not.toContain('Failed to load plugins')
  })

  it('lists distinct activated entries on demand and updates the open list', async () => {
    const { el, page } = mount()
    page.setTotal(3)
    page.setState('one', 'active')
    page.setState('two', 'loading')
    expect(el.querySelectorAll('li')).toHaveLength(0)
    el.querySelector('summary')!.click()
    await vi.waitFor(() => { expect(el.querySelector('li')?.textContent).toBe('one') })
    page.setState('one', 'active')
    page.setState('two', 'active')
    expect(Array.from(el.querySelectorAll('li'), row => row.textContent)).toEqual(['one', 'two'])
    el.querySelector('summary')!.click()
    await vi.waitFor(() => { expect(el.querySelectorAll('li')).toHaveLength(0) })
  })

  it('does not append click effects when motion is reduced', () => {
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }))
    const { el } = mount()
    const stage = el.querySelector<HTMLElement>('[role="progressbar"]')!
    const children = stage.childElementCount
    stage.click()
    expect(stage.childElementCount).toBe(children)
  })

  it('paces a burst, stops at actual activations and docks before handing off', async () => {
    const { el, page, stage } = pacedBoot()
    expect(el.textContent).toContain('0 / 10')
    vi.advanceTimersByTime(250)
    expect(Number(stage.getAttribute('aria-valuenow'))).toBeGreaterThan(0)
    expect(Number(stage.getAttribute('aria-valuenow'))).toBeLessThan(5)
    vi.advanceTimersByTime(1500)
    expect(el.textContent).toContain('5 / 10')
    for (let index = 5; index < 10; index++) page.setState(String(index), 'active')
    const done = page.finish()
    expect(el.textContent).toContain('5 / 10')
    vi.advanceTimersByTime(850)
    await done
    expect(el.textContent).toContain('10 / 10')
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('1')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('docks without counting a missing optional plugin when reduced motion is enabled', async () => {
    const { page, media, stage } = pacedBoot()
    const done = page.finish()
    media.matches = true
    media.dispatchEvent(new Event('change'))
    await done
    expect(stage.getAttribute('aria-valuenow')).toBe('5')
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('1')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not block mounting when the window stops delivering frames', async () => {
    const { page, stage } = pacedBoot()
    const done = page.finish()
    vi.advanceTimersByTime(50)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    await done
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('1')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('cancels animation on disposal and resolves the pending handoff', async () => {
    const { page, el } = pacedBoot()
    const done = page.finish()
    page.dispose()
    await done
    expect(vi.getTimerCount()).toBe(0)
    expect(el.childElementCount).toBe(0)
  })

  it('bounds the wait if the frame clock stalls', async () => {
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42)
    const { page, stage } = pacedBoot()
    const done = page.finish()
    vi.advanceTimersByTime(1500)
    await done
    expect(stage.style.getPropertyValue('--dsh-boot-progress')).toBe('1')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('lists failed entries', () => {
    const { el, page } = mount()
    page.setState('@deepseek-ai/dsh-client-ui-layout', 'failed')
    page.setState('ok', 'active')
    page.setState('@deepseek-ai/dsh-client-ui-tool', 'failed')
    expect(el.textContent).toContain('@deepseek-ai/dsh-client-ui-layout')
    expect(el.textContent).toContain('@deepseek-ai/dsh-client-ui-tool')
    expect(el.textContent).not.toContain('ok')
    expect(el.textContent).not.toContain('Loading plugins…')
    page.setState('@deepseek-ai/dsh-client-ui-layout', 'active')
    page.setState('@deepseek-ai/dsh-client-ui-tool', 'active')
    expect(el.querySelector('summary')?.textContent).toContain('Loading plugins…')
    expect(el.querySelector('[role="alert"]')).toBeNull()
  })

  it('shows the complete sweep report', () => {
    const { el, page } = mount()
    const report = 'web boot: 1 entry did not activate\nx: pending (waiting for service: y)'
    page.fail(report)
    page.setState('a', 'active')
    expect(el.textContent).toContain(report)
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(report)
    expect(el.textContent).not.toContain('Loading plugins…')
  })

  it('detaches on disposal', () => {
    const { el, page } = mount()
    page.dispose()
    expect(el.childNodes).toHaveLength(0)
  })
})
