/** Vector sources for the Web and Windows icon generators. */
import { fileURLToPath } from 'node:url'

const artwork = new URL('../packages/client/ui-brand-inkstone/src/client/assets/', import.meta.url)

/** Seal variants shared with the workbench. */
export const inkstoneSeals = {
  source: fileURLToPath(new URL('inkstone.svg', artwork)),
  compact: fileURLToPath(new URL('inkstone-small.svg', artwork)),
} as const

/** Paper gradient in the local coordinates of the tile rectangle. */
export const paperGradient = '<linearGradient id="paper" x2=".3" y2="1"><stop stop-color="#fffef7"/><stop offset="1" stop-color="#e0e7da"/></linearGradient>'
