/** Fullscreen preview shares one editor and one Session with the bottom-docked floating conversation. */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { expect, it, onTestFailed, onTestFinished } from 'vitest'
import { compareOrRefreshGolden, launchWebScaffold, seedSession, watchConsole, webSnapshotMode } from './scaffold.ts'
import { newEnglishPage, REPO_ROOT, saveFailureShot } from './support.ts'

const mode = webSnapshotMode()
const recording = new URL('../../../snapshots/web/live-interactions/session.v3.jsonl', import.meta.url)

it.skipIf(mode === 'record')('opens the current conversation above a fullscreen preview without replacing the editor', async () => {
  const scaffold = await launchWebScaffold({
    extraOverlayPath: fileURLToPath(new URL('./pin-browse-picker.overlay.yml', import.meta.url)),
  })
  onTestFinished(() => scaffold.close())
  const workspace = await scaffold.ctx.workspaceRegistry.create(scaffold.workspaceCwd, 'Ink preview')
  await workspace.attachSession(await seedSession(scaffold, await readFile(recording, 'utf8'), 'ink-preview'))
  const browser = await chromium.launch()
  onTestFinished(() => browser.close())
  const page = await newEnglishPage(browser)
  await page.addInitScript(() => { Object.defineProperty(navigator, 'platform', { value: 'Win32' }) })
  await page.setViewportSize({ width: 1440, height: 900 })
  const errors = watchConsole(page)
  onTestFailed(() => saveFailureShot(page, 'ink-floating-chat'))
  const capture = async (name: string): Promise<void> => {
    if (process.env.DSH_WEB_SCREENSHOTS === '1') await page.screenshot({ path: join(REPO_ROOT, `.artifacts/ink-chat-${name}.png`), animations: 'disabled' })
  }
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  await page.locator('[data-row-key^="workspace:"]').filter({ hasText: 'Ink preview' }).press('ArrowRight')
  await page.locator('[data-row-key="session:ink-preview"]').click()
  const editor = page.locator('[data-conversation-variant="main"] [data-composer-input]')
  await editor.fill('Read the current file')
  const original = await editor.elementHandle()
  const chat = page.locator('[data-ink-chat]')
  const launcher = page.locator('[data-ink-launcher]')
  const output = launcher.locator('[data-ink-chat-output]')
  const openButton = page.getByRole('button', { name: 'Open conversation', exact: true })
  const grip = chat.locator('[data-ink-chat-grip]')
  const dragLauncher = async (dx: number, dy: number): Promise<void> => {
    const state = await launcher.getAttribute('data-ink-launcher')
    const box = await launcher.boundingBox()
    if (!box) throw new Error('Launcher has no bounds')
    const startX = box.x + box.width / 2
    const startY = box.y + box.height / 2
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX + dx, startY + dy, { steps: 5 })
    await page.mouse.up()
    await expect.poll(async () => {
      const moved = await launcher.boundingBox()
      return moved !== null
        && Math.abs(moved.x - box.x - dx) < 2
        && Math.abs((moved.y + moved.height) - (box.y + box.height)) < 2
    }).toBe(true)
    expect(await launcher.getAttribute('data-ink-launcher')).toBe(state)
  }
  const fullscreen = page.locator('[data-sidebar-right-mode="fullscreen"]:visible')
  await page.locator('[data-sidebar-right-expand]').click()
  await fullscreen.waitFor()
  expect(await chat.count()).toBe(0)
  await fullscreen.click()

  await output.waitFor({ state: 'visible', timeout: 6000 })
  await expect.poll(() => output.textContent()).toContain('Event sourcing is a pattern')
  expect(await output.getAttribute('dir')).toBeNull()
  expect(await output.textContent()).not.toContain('Read the current file')
  expect(await launcher.locator('input, button').count()).toBe(0)
  expect(await page.getByRole('button', { name: 'Hide conversation' }).count()).toBe(0)
  expect(await editor.evaluate(element => element.closest('[inert]') !== null)).toBe(true)
  await expect.poll(() => launcher.evaluate(element => getComputedStyle(element).transform)).toBe('none')
  const compactBox = await launcher.boundingBox()
  if (!compactBox) throw new Error('Compact launcher has no bounds')
  expect(Math.abs((compactBox.x + compactBox.width / 2) - 720)).toBeLessThan(2)
  expect(compactBox.width).toBeGreaterThanOrEqual(536)
  expect(compactBox.width).toBeLessThanOrEqual(544)
  expect(compactBox.height).toBeGreaterThanOrEqual(34)
  expect(compactBox.height).toBeLessThanOrEqual(38)
  expect(compactBox.y + compactBox.height).toBeGreaterThan(875)
  await capture('compact')
  const states = [await chat.getAttribute('data-ink-chat'), await output.textContent()]
  await dragLauncher(-180, -160)
  const draggedCompact = await launcher.boundingBox()
  if (!draggedCompact) throw new Error('Dragged compact launcher has no bounds')

  await output.click()
  await expect.poll(() => editor.evaluate(element => document.activeElement === element)).toBe(true)
  expect(await editor.count()).toBe(1)
  expect(await editor.evaluate((element, first) => element === first, original)).toBe(true)
  expect(await editor.innerText()).toBe('Read the current file')
  await page.keyboard.insertText(' in Ink')
  await expect.poll(() => editor.innerText()).toBe('Read the current file in Ink')
  await expect.poll(() => chat.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return rect.height > 400
      && Math.abs(rect.bottom - (innerHeight - 20)) < 2
      && getComputedStyle(element).transform === 'none'
  })).toBe(true)
  const origin = await chat.boundingBox()
  if (!origin) throw new Error('Expanded chat has no bounds')
  expect(Math.abs((origin.x + origin.width / 2) - (draggedCompact.x + draggedCompact.width / 2))).toBeLessThan(2)
  expect(origin.y + origin.height).toBeGreaterThan(875)
  expect(origin.width).toBeGreaterThanOrEqual(716)
  expect(origin.width).toBeLessThanOrEqual(724)
  expect(await chat.locator('header[data-window-drag]').isVisible()).toBe(false)
  expect(await grip.locator('..').getByRole('button').count()).toBe(0)
  await capture('expanded')
  states.push(await chat.getAttribute('data-ink-chat'))

  // Dragging moves horizontally and pulls upward against bottom suction, then snaps back to the bottom edge.
  const gripBox = await grip.boundingBox()
  if (!gripBox) throw new Error('Drag area has no bounds')
  await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(gripBox.x + gripBox.width / 2 + 380, gripBox.y + gripBox.height / 2 - 160, { steps: 6 })
  await page.mouse.up()
  await expect.poll(() => chat.evaluate(element => element.getBoundingClientRect().left)).toBeGreaterThan(origin.x + 300)
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null && Math.abs((box.y + box.height) - (origin.y + origin.height)) < 2
  }).toBe(true)
  const moved = await chat.boundingBox()
  await page.keyboard.press('Control+Alt+j')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await expect.poll(async () => {
    const box = await launcher.boundingBox()
    return box !== null && moved !== null
      && Math.abs((box.x + box.width / 2) - (moved.x + moved.width / 2)) < 2
      && Math.abs((box.y + box.height) - (moved.y + moved.height)) < 2
  }).toBe(true)
  await page.keyboard.press('Control+Alt+j')
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('expanded')
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null && moved !== null
      && Math.abs(box.x - moved.x) < 2
      && Math.abs(box.y - moved.y) < 2
  }).toBe(true)

  // Resizing from the top-right corner grows width and height while keeping the bottom edge docked.
  const neHandle = chat.locator('[data-ink-chat-resize="ne"]')
  const handleBox = await neHandle.boundingBox()
  if (!handleBox || !moved) throw new Error('Resize handle has no bounds')
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x + 120, handleBox.y - 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(() => chat.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(moved.width + 80)
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null && Math.abs((box.y + box.height) - (origin.y + origin.height)) < 2
  }).toBe(true)

  // Double-clicking the titlebar resets both horizontal position and size back to the bottom-center default.
  expect(await grip.locator('..').getByRole('button').count()).toBe(0)
  await grip.dblclick()
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null
      && Math.abs((box.x + box.width / 2) - 720) < 2
      && Math.abs(box.y - origin.y) < 2
      && Math.abs(box.width - origin.width) < 2
  }).toBe(true)

  // Clicking outside the expanded floating panel automatically minimizes it back to the centered compact capsule.
  await page.mouse.click(120, 240)
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('compact')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await expect.poll(async () => {
    const box = await launcher.boundingBox()
    return box !== null && Math.abs((box.x + box.width / 2) - 720) < 2
  }).toBe(true)

  await openButton.press('Enter')
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('expanded')
  await expect.poll(() => editor.innerText()).toBe('Read the current file in Ink')

  await editor.press('Escape')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')

  await openButton.click()
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('expanded')
  await page.locator('[data-sidebar-right-mode="push"]:visible').click()
  await expect.poll(() => chat.count()).toBe(0)
  expect(await editor.evaluate((element, first) => element === first, original)).toBe(true)
  expect(await editor.innerText()).toBe('Read the current file in Ink')

  // Windows caption mode centers the expanded card and capsule inside the preview bounds.
  await page.evaluate(() => {
    const root = document.documentElement
    root.dataset.platform = 'win32'
    root.dataset.windowsTitlebar = ''
    root.style.setProperty('--dsh-windows-titlebar-height', '40px')
  })
  await fullscreen.click()
  await chat.waitFor({ state: 'attached' })
  if (await chat.getAttribute('data-ink-chat') !== 'expanded') await openButton.click()
  await grip.waitFor({ timeout: 5000 })
  await expect.poll(() => chat.evaluate((element) => {
    const preview = document.querySelector('[data-sidebar-right-panel="fullscreen"]')?.getBoundingClientRect()
    const bounds = element.getBoundingClientRect()
    return preview !== undefined && preview.left > 0 && preview.width > innerWidth / 2
      && bounds.left >= preview.left + 12 && bounds.right <= preview.right - 12
      && Math.abs((bounds.left + bounds.width / 2) - (preview.left + preview.width / 2)) < 4
  })).toBe(true)
  await capture('windows')
  await page.keyboard.press('Control+Alt+j')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await expect.poll(() => launcher.evaluate((element) => {
    const preview = document.querySelector('[data-sidebar-right-panel="fullscreen"]')?.getBoundingClientRect()
    const bounds = element.getBoundingClientRect()
    return preview !== undefined
      && bounds.left >= preview.left + 12 && bounds.right <= preview.right - 12
      && Math.abs((bounds.left + bounds.width / 2) - (preview.left + preview.width / 2)) < 4
  })).toBe(true)
  await capture('windows-compact')
  await openButton.click()
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('expanded')
  await page.evaluate(() => {
    const root = document.documentElement
    delete root.dataset.platform
    delete root.dataset.windowsTitlebar
    root.style.removeProperty('--dsh-windows-titlebar-height')
  })

  // Dark theme and 390px narrow viewport stay contained without overflow.
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 780 })
  await expect.poll(() => chat.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 0 && rect.right <= innerWidth && rect.top > 0 && rect.bottom <= innerHeight
  })).toBe(true)
  await capture('narrow')
  await page.keyboard.press('Control+Alt+j')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await expect.poll(() => launcher.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 12 && rect.right <= innerWidth - 12 && rect.bottom <= innerHeight - 12
  })).toBe(true)
  await capture('narrow-prompt')
  states.push(await chat.getAttribute('data-ink-chat'))
  expect(errors.pageErrors).toEqual([])
  await compareOrRefreshGolden(fileURLToPath(new URL('./expected/ink-floating-chat/states.expected.md', import.meta.url)), states.join('\n'), mode)

  // Windows desktop preload: collapsing the left sidebar in fullscreen preview keeps the sidebar toggle visible and clickable
  // above the tab strip, aligns the add button with tabs, uses the compare-split icon, and fills the strip width with open tabs.
  const winPage = await newEnglishPage(browser)
  await winPage.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { value: 'Win32' })
    const snapshot = { schemaVersion: 1, bindings: {} }
    Object.assign(window, {
      dshDesktop: {
        protocolVersion: 1,
        keyboard: { subscribe: () => () => {}, closeWindow: async () => {} },
        shortcuts: {
          get: async () => ({ ...snapshot, status: 'ready' }),
          subscribe: () => () => {},
          recording: async () => {},
          edit: async () => ({ status: 'not-ready', snapshot }),
        },
      },
    })
    const mark = (): void => {
      document.documentElement.setAttribute('data-platform', 'win32')
      document.documentElement.setAttribute('data-windows-titlebar', '')
      document.documentElement.style.setProperty('--dsh-windows-titlebar-height', '40px')
    }
    if (document.documentElement === null) document.addEventListener('DOMContentLoaded', mark, { once: true })
    else mark()
  })
  await winPage.setViewportSize({ width: 1600, height: 900 })
  const winErrors = watchConsole(winPage)
  for (let i = 1; i <= 7; i += 1) {
    await writeFile(join(scaffold.workspaceCwd, `f${i}.ts`), `export const n = ${i}\n`)
  }
  await winPage.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  await winPage.locator('[data-row-key^="workspace:"]').filter({ hasText: 'Ink preview' }).press('ArrowRight')
  await winPage.locator('[data-row-key="session:ink-preview"]').click()
  await winPage.locator('[data-sidebar-right-expand]').click()
  await winPage.locator('[data-sidebar-right-mode="fullscreen"]:visible').click()
  await winPage.locator('[data-sidebar-right-panel="fullscreen"]').waitFor()
  const sidebarToggle = winPage.locator('[data-sidebar-caption] [data-sidebar-toggle]')
  await sidebarToggle.click()
  await winPage.locator('[data-windows-caption][data-sidebar-collapsed]').waitFor()
  await expect.poll(() => sidebarToggle.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return box.width >= 24 && hit !== null && element.contains(hit)
  })).toBe(true)
  expect(await winPage.locator('[data-dockkit-split-button] [data-icon="dsw-icon-compare-split-outline-regular"]').count()).toBeGreaterThan(0)
  await winPage.locator('[data-sidebar-right-guide-entry="files"]').click()
  const fileTree = winPage.locator('[data-files-navigator]:visible')
  for (let i = 1; i <= 7; i += 1) {
    const row = fileTree.getByRole('button', { name: `f${i}.ts`, exact: true })
    await row.waitFor()
    await row.dblclick()
  }
  if (process.env.DSH_WEB_SCREENSHOTS === '1') {
    await winPage.screenshot({ path: join(REPO_ROOT, '.artifacts/ink-chat-windows-collapsed-tabs.png'), animations: 'disabled' })
  }
  const tabMetrics = await winPage.evaluate(() => {
    const add = document.querySelector('[data-dockkit-add-tab]')?.getBoundingClientRect()
    const inactive = document.querySelector('[data-dockkit-tab][aria-selected="false"]')?.getBoundingClientRect()
    const strip = document.querySelector('[data-dockkit-strip]')?.getBoundingClientRect()
    const stripTabs = document.querySelector<HTMLElement>('[data-dockkit-strip-tabs]')
    const stripTabsRect = stripTabs?.getBoundingClientRect()
    const fill = document.querySelector('[data-dockkit-strip-fill]')?.getBoundingClientRect()
    const tabs = [...document.querySelectorAll('[data-dockkit-tab]')].map(el => el.getBoundingClientRect().width)
    return {
      addY: add ? add.y + add.height / 2 : null,
      inactiveY: inactive ? inactive.y + inactive.height / 2 : null,
      stripW: strip?.width ?? null,
      stripTabsW: stripTabsRect?.width ?? null,
      scrollW: stripTabs?.scrollWidth ?? null,
      fillW: fill?.width ?? null,
      tabs,
    }
  })
  expect(tabMetrics.addY).not.toBeNull()
  expect(tabMetrics.inactiveY).not.toBeNull()
  expect(Math.abs(tabMetrics.addY! - tabMetrics.inactiveY!)).toBeLessThan(2)
  expect(tabMetrics.stripTabsW).toBeGreaterThanOrEqual(7 * 160)
  expect(tabMetrics.fillW).toBeLessThanOrEqual(1)
  await sidebarToggle.click()
  await winPage.locator('[data-windows-caption]:not([data-sidebar-collapsed])').waitFor()
  expect(winErrors.pageErrors).toEqual([])
})
