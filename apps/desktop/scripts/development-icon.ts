/** Windows taskbar artwork for unpackaged Electron windows. */

import { fileURLToPath } from 'node:url'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import sharp from 'sharp'
import { packIco, TRAY_ICON_SIZES } from './render-tray-icon.ts'

const mark = fileURLToPath(new URL('../../../packages/client/ui-brand-inkstone/src/client/assets/mark-v2.svg', import.meta.url))
const paper = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">'
  + '<rect width="512" height="512" rx="112" fill="#eceee8"/></svg>')

/**
 * Render the sidebar mark on a light tile for both light and dark Windows taskbars.
 * @param output - Absolute path to the development ICO file.
 */
export async function prepareDevelopmentIcon(output: string): Promise<void> {
  const glyph = await sharp(mark, { density: 288 }).resize(448, 448).png().toBuffer()
  const tile = await sharp(paper).composite([{ input: glyph }]).png().toBuffer()
  const entries = await Promise.all([...TRAY_ICON_SIZES, 96, 128, 256].map(async size => ({
    size,
    png: await sharp(tile).resize(size, size).png().toBuffer(),
  })))
  await writeFileAtomic(output, packIco(entries), { mode: 0o644 })
}
