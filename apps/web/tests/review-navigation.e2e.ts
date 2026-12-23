/** Multi-file review on a recorded turn, with long comparisons served at the summary's original indexes. */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { expect, it, onTestFailed, onTestFinished } from 'vitest'
import { compareOrRefreshGolden, launchWebScaffold, seedSession, watchConsole, webSnapshotMode } from './scaffold.ts'
import { newEnglishPage, REPO_ROOT, saveFailureShot } from './support.ts'

const mode = webSnapshotMode()
const fixture = join(REPO_ROOT, 'snapshots/web/changed-files-turn/session.v3.jsonl')

it.skipIf(mode === 'record')('keeps file controls and individual reading positions across review widths', async () => {
  const scaffold = await launchWebScaffold({})
  onTestFinished(() => scaffold.close())
  const session = await seedSession(scaffold, await readFile(fixture, 'utf8'), 'review-navigation')
  const browser = await chromium.launch()
  onTestFinished(() => browser.close())
  const page = await newEnglishPage(browser)
  onTestFailed(() => saveFailureShot(page, 'review-navigation'))
  const errors = watchConsole(page)
  const files = ['src/components/review/long-file-name-before.ts', 'notes.txt'].map(path => ({ path, display: path, added: 1, deleted: 1 }))
  await page.route('**/api/changes.summary?*', route => route.fulfill({ json: {
    turn: 1, cwd: scaffold.workspaceCwd, total: files.length, added: 2, deleted: 2, files,
  } }))
  await page.route('**/api/changes.diff?*', (route) => {
    const index = Number(new URL(route.request().url()).searchParams.get('index'))
    const lines = ['-before', '+after', ...Array.from({ length: 120 }, (_, at) => ` line ${at + 2}`)]
    return route.fulfill({ json: {
      kind: 'text', path: files[index]!.path, display: files[index]!.display, before: true, after: true, coarse: false,
      hunks: [1, 160].map(start => ({ oldStart: start, oldLines: 121, newStart: start, newLines: 121, lines })),
    } })
  })
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  await page.locator('[data-row-key^="workspace:"]').first().press('ArrowRight')
  await page.locator(`[data-row-key="session:${session}"]`).click()
  await page.locator('[data-changed-files]').getByRole('button', { name: 'Review this turn’s changes in the sidebar' }).click()
  const review = page.locator('[data-changes-review]')
  const selector = review.getByRole('button', { name: 'Choose the file to review' })
  const previous = review.getByRole('button', { name: 'Previous file' })
  const next = review.getByRole('button', { name: 'Next file' })
  const column = review.locator('[data-diff-side="right"]')
  await column.waitFor()
  const panel = page.locator('[data-sidebar-right-panel]', { has: review })
  for (const [width, colorScheme] of [[540, 'light'], [340, 'dark']] as const) {
    await page.emulateMedia({ colorScheme })
    await panel.evaluate((element, pixels) => {
      element.style.setProperty('width', `${pixels}px`, 'important')
    }, width)
    await expect.poll(() => review.evaluate(element => element.clientWidth < 480)).toBe(width < 480)
    await expect.poll(() => review.evaluate((element) => {
      const header = element.firstElementChild!
      const bounds = header.getBoundingClientRect()
      return [...header.querySelectorAll('button')].every((button) => {
        const box = button.getBoundingClientRect()
        return box.width > 0 && box.left >= bounds.left && box.right <= bounds.right
      })
    })).toBe(true)
    const path = await selector.boundingBox()
    const step = await next.boundingBox()
    if (path === null || step === null) throw new Error('Review selector or step button is missing')
    expect(step.y > path.y + path.height).toBe(width < 480)
    if (process.env.DSH_WEB_SCREENSHOTS === '1') await review.screenshot({ path: join(REPO_ROOT, `.artifacts/inkstone-review-${width}.png`) })
  }
  expect(await previous.isDisabled()).toBe(true)
  await review.getByRole('button', { name: 'Next change' }).click()
  await expect.poll(() => column.evaluate(pane => pane.scrollTop)).toBeGreaterThan(540)
  const target = await column.locator('[data-review-target]').textContent()
  await review.getByRole('button', { name: 'Previous change' }).click()
  await expect.poll(() => column.evaluate(pane => pane.scrollTop)).toBe(0)
  await column.evaluate((pane) => { pane.scrollTop = 540 })
  await next.click()
  await review.locator('[data-review-file="notes.txt"]').waitFor()
  expect(await column.evaluate(pane => pane.scrollTop)).toBe(0)
  await column.evaluate((pane) => { pane.scrollTop = 216 })
  await previous.click()
  await expect.poll(() => column.evaluate(pane => pane.scrollTop)).toBe(540)
  const first = await selector.getAttribute('aria-description')
  await selector.press('ArrowRight')
  await expect.poll(() => column.evaluate(pane => pane.scrollTop)).toBe(216)
  const second = await selector.getAttribute('aria-description')
  await compareOrRefreshGolden(fileURLToPath(new URL('./expected/review-navigation/files.expected.md', import.meta.url)), `${first}\n${second}\n${target}`, mode)
  expect(errors.pageErrors).toEqual([])
})
