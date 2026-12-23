/** Committed browser and launcher artwork against the Inkstone seals. */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { inkstoneSeals } from '../../../scripts/inkstone-artwork.ts'
import { APP_ICON_VARIANTS, ICON_OUTPUT_DIRECTORY, favicons, tileDocument } from '../scripts/render-app-icons.ts'
import { pngSize } from './png-size.ts'

describe('web install icons', () => {
  it('ships every declared variant at its declared edge', async () => {
    for (const variant of APP_ICON_VARIANTS) {
      expect(pngSize(await readFile(join(ICON_OUTPUT_DIRECTORY, variant.file))))
        .toEqual([variant.size, variant.size])
    }
  })

  it('uses the full seal for all launcher icons and rounds only the unmasked variants', async () => {
    const source = await readFile(inkstoneSeals.source, 'utf8')
    for (const { kind } of APP_ICON_VARIANTS) {
      const tile = tileDocument(source, kind)
      expect(tile).toContain(source.slice(source.indexOf('<g id="night"')))
      expect(tile).toContain(kind === 'rounded' ? 'rx="115"' : 'rx="0"')
    }
  })

  it('uses the compact seal with a fixed palette for each tab colour', async () => {
    const source = await readFile(inkstoneSeals.compact, 'utf8')
    const tabs = favicons(source)
    for (const [file, svg] of Object.entries(tabs)) {
      expect(await readFile(join(ICON_OUTPUT_DIRECTORY, file), 'utf8')).toBe(svg)
      expect(svg).toContain(source.match(/<path\b[^>]*>/u)![0])
      expect(svg).not.toMatch(/<style>|var\(/u)
    }
    expect(tabs['favicon.svg']).toContain('color="#142f31"')
    expect(tabs['favicon-dark.svg']).toContain('color="#e2eee4"')
  })

  it('rejects non-PNG bytes and incomplete image headers', () => {
    expect(() => pngSize(Buffer.from('<svg/>'))).toThrow(/PNG IHDR/)
    expect(() => pngSize(Buffer.alloc(33))).toThrow(/PNG IHDR/)
  })

  it('rejects a missing seal view box or night palette before generating assets', () => {
    expect(() => tileDocument('<svg/>', 'rounded')).toThrow(/missing seal view box/)
    expect(() => favicons('<svg/>')).toThrow(/missing compact seal palette/)
  })
})
