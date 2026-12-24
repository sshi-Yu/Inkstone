/** Fullscreen preview shares one editor and one Session with the bottom-docked floating conversation. */
import { readFile } from 'node:fs/promises'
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
  const compactInput = page.locator('[data-ink-chat-input]')
  const openButton = page.getByRole('button', { name: 'Open conversation', exact: true })
  const minimize = page.getByRole('button', { name: 'Minimize conversation' })
  const fullscreen = page.locator('[data-sidebar-right-mode="fullscreen"]:visible')
  await page.locator('[data-sidebar-right-expand]').click()
  await fullscreen.waitFor()
  expect(await chat.count()).toBe(0)
  await fullscreen.click()

  // Compact editable input capsule anchors to the bottom-left and mirrors the current draft.
  await compactInput.waitFor({ state: 'visible', timeout: 6000 })
  await expect.poll(() => compactInput.inputValue()).toBe('Read the current file')
  expect(await editor.evaluate(element => element.closest('[inert]') !== null)).toBe(true)
  const compactBox = await launcher.boundingBox()
  if (!compactBox) throw new Error('Compact launcher has no bounds')
  expect(compactBox.x).toBeLessThan(120)
  expect(compactBox.y + compactBox.height).toBeGreaterThan(840)
  await capture('compact')
  const states = [await chat.getAttribute('data-ink-chat')]

  // Clicking the compact input expands the floating card and focuses the same resident editor for direct typing.
  await compactInput.click()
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
  expect(origin.x).toBeLessThan(40)
  expect(origin.y + origin.height).toBeGreaterThan(875)
  expect(origin.width).toBeGreaterThanOrEqual(524)
  expect(origin.width).toBeLessThanOrEqual(532)
  expect(await chat.locator('header[data-window-drag]').isVisible()).toBe(false)
  await capture('expanded')
  states.push(await chat.getAttribute('data-ink-chat'))

  // Dragging moves horizontally and pulls upward against bottom suction, then snaps back to the bottom edge.
  const grip = chat.locator('[data-ink-chat-grip]')
  const gripBox = await grip.boundingBox()
  if (!gripBox) throw new Error('Drag area has no bounds')
  await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(gripBox.x + gripBox.width / 2 + 220, gripBox.y + gripBox.height / 2 - 160, { steps: 6 })
  await page.mouse.up()
  await expect.poll(() => chat.evaluate(element => element.getBoundingClientRect().left)).toBeGreaterThan(origin.x + 160)
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null && Math.abs((box.y + box.height) - (origin.y + origin.height)) < 2
  }).toBe(true)
  const moved = await chat.boundingBox()
  await page.keyboard.press('Control+Alt+j')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await page.keyboard.press('Control+Alt+j')
  await minimize.waitFor({ timeout: 5000 })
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
  await page.mouse.move(handleBox.x + 80, handleBox.y - 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(() => chat.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(moved.width + 50)
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null && Math.abs((box.y + box.height) - (origin.y + origin.height)) < 2
  }).toBe(true)

  // Double-clicking the titlebar resets both horizontal position and size back to the bottom-left default.
  await grip.dblclick()
  await expect.poll(async () => {
    const box = await chat.boundingBox()
    return box !== null
      && Math.abs(box.x - origin.x) < 2
      && Math.abs(box.y - origin.y) < 2
      && Math.abs(box.width - origin.width) < 2
  }).toBe(true)

  // Clicking outside the expanded floating panel automatically minimizes it back to the compact capsule.
  await page.mouse.click(1100, 240)
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('compact')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')

  // Focusing the compact input and typing directly expands the floating card and forwards typed text.
  await compactInput.focus()
  await page.keyboard.type('!')
  await expect.poll(() => chat.getAttribute('data-ink-chat')).toBe('expanded')
  await expect.poll(() => editor.innerText()).toBe('Read the current file in Ink!')
  await page.keyboard.press('Backspace')
  await expect.poll(() => editor.innerText()).toBe('Read the current file in Ink')

  // Pressing Escape minimizes; Hide morphs the bottom-left capsule into a circular orb.
  await editor.press('Escape')
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await page.getByRole('button', { name: 'Hide conversation' }).click()
  states.push(await chat.getAttribute('data-ink-chat'))
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('hidden')
  await expect.poll(async () => {
    const box = await launcher.boundingBox()
    return box !== null && box.x < 80 && box.width <= 46
  }).toBe(true)
  await capture('hidden')

  // Opening from the orb and clicking Return to split view restores the docked conversation with the same editor.
  await openButton.click()
  await minimize.waitFor()
  await page.getByRole('button', { name: 'Return to split view' }).click()
  await expect.poll(() => chat.count()).toBe(0)
  expect(await editor.evaluate((element, first) => element === first, original)).toBe(true)
  expect(await editor.innerText()).toBe('Read the current file in Ink')

  // Windows caption mode keeps the expanded card and bottom-left capsule strictly inside the preview bounds.
  await page.evaluate(() => {
    const root = document.documentElement
    root.dataset.platform = 'win32'
    root.dataset.windowsTitlebar = ''
    root.style.setProperty('--dsh-windows-titlebar-height', '36px')
  })
  await fullscreen.click()
  await minimize.waitFor({ timeout: 5000 })
  await expect.poll(() => chat.evaluate((element) => {
    const preview = document.querySelector('[data-sidebar-right-panel="fullscreen"]')?.getBoundingClientRect()
    const bounds = element.getBoundingClientRect()
    return preview !== undefined && preview.left > 0 && preview.width > innerWidth / 2
      && bounds.left >= preview.left + 12 && bounds.right <= preview.right - 12
  })).toBe(true)
  await capture('windows')
  await minimize.click()
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await expect.poll(() => launcher.evaluate((element) => {
    const preview = document.querySelector('[data-sidebar-right-panel="fullscreen"]')?.getBoundingClientRect()
    const bounds = element.getBoundingClientRect()
    return preview !== undefined && bounds.left >= preview.left + 12 && bounds.left < preview.left + 80
  })).toBe(true)
  await capture('windows-compact')
  await compactInput.click()
  await minimize.waitFor({ timeout: 5000 })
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
  await minimize.click()
  await expect.poll(() => launcher.getAttribute('data-ink-launcher')).toBe('compact')
  await capture('narrow-prompt')
  states.push(await chat.getAttribute('data-ink-chat'))
  expect(errors.pageErrors).toEqual([])
  await compareOrRefreshGolden(fileURLToPath(new URL('./expected/ink-floating-chat/states.expected.md', import.meta.url)), states.join('\n'), mode)
})
