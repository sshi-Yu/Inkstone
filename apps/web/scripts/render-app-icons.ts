/** Generate browser tab and install icons with `pnpm --filter @deepseek-ai/dsh-web-frontend run render:app-icons`. */
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inkstoneSeals, paperGradient } from '../../../scripts/inkstone-artwork.ts'

/** Directory of the checked-in icons copied to the Web distribution. */
export const ICON_OUTPUT_DIRECTORY = fileURLToPath(new URL('../public/', import.meta.url))

/** Radius guaranteed to survive a launcher mask as a fraction of the icon edge. */
export const MASKABLE_SAFE_RADIUS_RATIO = 0.4

/** Masked launchers keep the entire paper tile and scale only the seal. */
export const MASKABLE_ARTWORK_SCALE = 0.9

/** One installed icon and its platform's corner treatment. */
export interface AppIconVariant {
  readonly file: string
  readonly size: number
  readonly kind: 'rounded' | 'tile' | 'maskable'
}

/** Safari and maskable launchers supply their own corner masks. */
export const APP_ICON_VARIANTS: readonly AppIconVariant[] = [
  { file: 'icon-192.png', size: 192, kind: 'rounded' },
  { file: 'icon-512.png', size: 512, kind: 'rounded' },
  { file: 'icon-maskable-512.png', size: 512, kind: 'maskable' },
  { file: 'apple-touch-icon.png', size: 180, kind: 'tile' },
]

/**
 * Keep the vector seal centered when changing the launcher mask.
 * @param source - Detailed seal SVG.
 * @param kind - Corner and safe-area treatment.
 * @returns Square tile SVG with the original seal view box.
 */
export function tileDocument(source: string, kind: AppIconVariant['kind']): string {
  const viewBox = /<svg\b[^>]*\bviewBox="([^"]+)"[^>]*>/u.exec(source)
  if (!viewBox) throw new Error('app icons: missing seal view box')
  const edge = 448 * (kind === 'maskable' ? MASKABLE_ARTWORK_SCALE : 1)
  const inset = (512 - edge) / 2
  const seal = source.replace(viewBox[0], `<svg x="${inset}" y="${inset}" width="${edge}" height="${edge}" viewBox="${viewBox[1]}">`)
  return '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">'
    + paperGradient + `<rect width="512" height="512" rx="${kind === 'rounded' ? 115 : 0}" fill="url(#paper)"/>`
    + seal + '</svg>'
}

/**
 * Resolve both palettes without relying on fragment support in the browser tab.
 * @param source - Compact seal SVG with the night palette on its target group.
 * @returns Fixed-colour SVGs selected by the document's icon links.
 */
export function favicons(source: string): Record<'favicon.svg' | 'favicon-dark.svg', string> {
  const night = /<style>\s*#night:target\s*\{\s*color:\s*(#[\da-f]+);\s*--sun:\s*(#[\da-f]+);\s*\}\s*<\/style>/iu.exec(source)
  const ink = /id="night" color="(#[\da-f]+)"/iu.exec(source)
  const sun = /var\(--sun,\s*(#[\da-f]+)\)/iu.exec(source)
  if (!night || !ink || !sun) throw new Error('app icons: missing compact seal palette')
  const seal = source.replace(night[0], '').replace(/\n\s*\n/gu, '\n')
  const render = (color: string, disc: string): string => seal.replace(ink[0], `color="${color}"`).replace(sun[0], disc)
  return { 'favicon.svg': render(ink[1]!, sun[1]!), 'favicon-dark.svg': render(night[1]!, night[2]!) }
}

/**
 * Rasterize each tile at four samples per axis before reducing it to its launcher size.
 * @param source - Detailed seal SVG.
 * @returns One PNG per declared variant, in order.
 */
export async function renderAppIcons(source: string): Promise<readonly { variant: AppIconVariant; png: Buffer }[]> {
  const { default: sharp } = await import('sharp')
  return Promise.all(APP_ICON_VARIANTS.map(async (variant) => {
    const svg = tileDocument(source, variant.kind)
    const raster = await sharp(Buffer.from(svg), { density: 72 * variant.size * 4 / 512 }).png().toBuffer()
    const png = await sharp(raster).resize(variant.size, variant.size).png().toBuffer()
    return { variant, png }
  }))
}

async function main(): Promise<void> {
  const tabs = favicons(await readFile(inkstoneSeals.compact, 'utf8'))
  const icons = await renderAppIcons(await readFile(inkstoneSeals.source, 'utf8'))
  await Promise.all([
    ...Object.entries(tabs).map(([file, svg]) => writeFile(resolve(ICON_OUTPUT_DIRECTORY, file), svg)),
    ...icons.map(({ variant, png }) => writeFile(resolve(ICON_OUTPUT_DIRECTORY, variant.file), png)),
  ])
  console.info(`app icons: wrote ${Object.keys(tabs).length} favicons and ${icons.length} install icons to ${ICON_OUTPUT_DIRECTORY}`)
}

if (process.argv[1] !== undefined && import.meta.filename === resolve(process.argv[1])) await main()
