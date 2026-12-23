/** Read-only projection of the current Cordis Loader plugin entries. */

import { scheduler } from 'node:timers/promises'
import type { Context, FiberState } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/cordis-plugin-loader'
// Type-only: the optional agent-preset roster resolved through `ctx.get`.
import type {} from '@deepseek-ai/dsh-agent-preset-registry'
import type {} from '@deepseek-ai/dsh-app-boot'
import { TypertRemoteService, Remote } from '@deepseek-ai/dsh-typert-protocol'
// Typert-generated ./typert and ./remote artifacts import Zod at runtime.
import type {} from 'zod'
import type { PluginLocalizedMeta } from '@deepseek-ai/dsh-package-manifest'
import type {
  AgentPresetPluginGroup,
  PluginEntryId,
  PluginFiberPhase,
  PluginInventoryEntry,
  PluginInventorySnapshot,
} from './types.ts'

export type * from './types.ts'

/**
 * Brand an existing Loader-tree entry id at the owning boundary.
 * @param value - the entry id as the Loader tree spells it.
 * @returns the same id as the inventory's branded entry id.
 */
export function pluginEntryId(value: string): PluginEntryId {
  return value as PluginEntryId
}

/** Runtime mirror: FiberState is a cross-package const enum. */
const FIBER_STATE = {
  PENDING: 0 as FiberState.PENDING,
  LOADING: 1 as FiberState.LOADING,
  ACTIVE: 2 as FiberState.ACTIVE,
  FAILED: 3 as FiberState.FAILED,
  DISPOSED: 4 as FiberState.DISPOSED,
  UNLOADING: 5 as FiberState.UNLOADING,
} as const

/** Complete public projection of Cordis Fiber states. */
const FIBER_PHASE = {
  [FIBER_STATE.PENDING]: 'pending',
  [FIBER_STATE.LOADING]: 'loading',
  [FIBER_STATE.ACTIVE]: 'active',
  [FIBER_STATE.FAILED]: 'failed',
  [FIBER_STATE.DISPOSED]: null,
  [FIBER_STATE.UNLOADING]: 'unloading',
} as const satisfies Record<FiberState, PluginFiberPhase>

/** Remote-only service exposing the Loader's current non-group entry state. */
export class PluginInventoryGateway extends TypertRemoteService {
  static inject = ['loader']

  constructor(ctx: Context) {
    super(ctx, 'pluginInventory')
  }

  /**
   * Read the Loader directly on every call. Cordis's internal plugin/status
   * events already maintain Entry.fiber and Fiber.state, so a second cache
   * would only add another lifecycle truth to keep synchronized.
   *
   * When an agent-preset roster is composed, the snapshot also carries each
   * preset's composition rows, because those rows — not the Loader's own
   * entries — are where a deployment that mounts the roster runs its
   * model-facing plugins.
   * @param view - `status` reads only Loader state and management availability. Omit for the full inventory.
   * @returns Current non-group Loader entries in Loader order, with display metadata and preset compositions in the full view.
   */
  @Remote('list')
  async list(view?: 'status' | 'full'): Promise<PluginInventorySnapshot> {
    return readPluginInventory(this.ctx, (specifier, parentURL) => this.ctx.get('pluginPackages')?.metaOf(specifier, parentURL), view)
  }
}

export default PluginInventoryGateway

/** Read current Loader entries and optional preset compositions.
 * @param ctx Context with the Loader service.
 * @param metaOf Display metadata read once per module specifier and resolution base in this snapshot.
 * @param view Request `status` to skip package resources and preset compositions. Defaults to `full`.
 * @returns Current entry states, read from the Loader on every call, with the display metadata `metaOf` supplies.
 */
export async function readPluginInventory(
  ctx: Context,
  metaOf: (specifier: string, parentURL: string) => PluginLocalizedMeta | undefined,
  view?: 'status' | 'full',
): Promise<PluginInventorySnapshot> {
  const pending: { base: string | undefined; entry: PluginInventoryEntry }[] = []
  for (const entry of ctx.loader.entries()) {
    if (entry.options.group) continue
    const fiber = entry.fiber
    const fiberPhase = fiber === undefined ? null : FIBER_PHASE[fiber.state]
    let diagnostic: string | undefined
    if (fiber !== undefined && fiberPhase === 'failed') {
      try { await fiber.await() } catch (error) { diagnostic = error instanceof Error ? error.message : String(error) }
    }
    pending.push({
      base: entry.parent.tree.ctx.baseUrl,
      entry: {
        entryId: pluginEntryId(entry.id),
        moduleName: entry.options.name,
        enabled: !entry.disabled,
        fiberPhase,
        ...diagnostic === undefined ? {} : { diagnostic },
      },
    })
  }
  const management = ctx.get('pluginManager') === undefined ? {} : { managementAvailable: true }
  if (view === 'status') return { entries: pending.map(({ entry }) => entry), ...management }
  const compositions = await ctx.get('agentPresets')?.compositionInventory()
  const metadata = new Map<string, PluginLocalizedMeta | undefined>()
  const display = async (specifier: string, base: string | undefined) => {
    if (base === undefined) return undefined
    const key = JSON.stringify([base, specifier])
    if (!metadata.has(key)) {
      if (metadata.size > 0) await scheduler.yield()
      metadata.set(key, metaOf(specifier, base))
    }
    return metadata.get(key)
  }
  const entries: PluginInventoryEntry[] = []
  for (const { entry, base } of pending) {
    const meta = await display(entry.moduleName, base)
    entries.push(meta === undefined ? entry : { ...entry, meta })
  }
  if (compositions === undefined) return { entries, ...management }
  const agentPresets: AgentPresetPluginGroup[] = []
  for (const composition of compositions) {
    const rows = []
    for (const { fiberState, ...row } of composition.rows) {
      const meta = await display(row.moduleName, ctx.baseUrl)
      rows.push({ ...row, fiberPhase: fiberState === undefined ? null : FIBER_PHASE[fiberState],
        ...meta === undefined ? {} : { meta } })
    }
    agentPresets.push({ ...composition, rows })
  }
  return { entries, agentPresets, ...management }
}
