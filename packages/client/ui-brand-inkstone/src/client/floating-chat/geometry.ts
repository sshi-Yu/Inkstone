/** Window-local bottom-docked geometry, clamping, resizing and magnetic snapping for fullscreen chat. */

/** Presentation mode of the floating conversation above a fullscreen preview. */
export type ChatMode = 'compact' | 'expanded'

/** Horizontal reference the floating surface anchors its center to across viewport resizes. */
export type HorizontalAnchor = 'left' | 'center' | 'right'

/** Top and side handles driving an interactive resize gesture from the bottom-docked edge. */
export type ResizeEdge = 'n' | 'e' | 'w' | 'ne' | 'nw'

/** The panel and its collapsed launcher share bottom-docked horizontal placement. */
export interface ChatPreference {
  readonly mode: ChatMode
  readonly anchor: HorizontalAnchor
  readonly insetX: number
  readonly width: number | null
  readonly height: number | null
}

/** Available preview viewport bounds in CSS pixels relative to the frame container. */
export interface ViewportBounds {
  readonly start: number
  readonly width: number
  readonly height: number
  readonly topClearance: number
}

/** Resolved floating panel rectangle in frame coordinates. */
export interface PanelRect {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** Minimum horizontal distance in px from any preview viewport edge. */
export const EDGE_MARGIN = 40

/** Resting inset in px from the bottom edge. */
export const DEFAULT_MARGIN = 20

/** Distance in px from the resting left/right edge within which a released drag snaps cleanly. */
export const SNAP_THRESHOLD = 28

/** Maximum damped upward lift in px while pulling against the bottom magnetic tether. */
export const BOTTOM_TETHER_MAX_LIFT = 28

/** Default expanded panel width in px on wide viewports. */
export const DEFAULT_PANEL_WIDTH = 720

/** Default expanded panel height ceiling in px. */
export const DEFAULT_PANEL_HEIGHT = 760

/** Minimum interactive width in px when viewport room permits. */
export const MIN_PANEL_WIDTH = 720

/** Maximum interactive width in px. */
export const MAX_PANEL_WIDTH = 1014

/** Minimum interactive height in px when viewport room permits. */
export const MIN_PANEL_HEIGHT = 380

/** Maximum interactive height in px. */
export const MAX_PANEL_HEIGHT = 860

/** Default window preference: output capsule and expanded panel centered at the bottom. */
export const DEFAULT_CHAT_PREFERENCE: ChatPreference = {
  mode: 'compact',
  anchor: 'center',
  insetX: 0,
  width: null,
  height: null,
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function ownField(target: object, key: string): unknown {
  return Object.getOwnPropertyDescriptor(target, key)?.value
}

function finiteNonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : fallback
}

function finiteDimension(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.round(clamp(value, min, max))
}

function sizeLimits(bounds: ViewportBounds): { minW: number; maxW: number; minH: number; maxH: number } {
  const availW = Math.max(240, bounds.width - bounds.start - EDGE_MARGIN * 2)
  const availH = Math.max(240, bounds.height - bounds.topClearance - DEFAULT_MARGIN)
  return {
    minW: Math.min(MIN_PANEL_WIDTH, availW),
    maxW: Math.min(MAX_PANEL_WIDTH, availW),
    minH: Math.min(MIN_PANEL_HEIGHT, availH),
    maxH: Math.min(MAX_PANEL_HEIGHT, availH),
  }
}

/**
 * Restore only supported presentation fields from browser storage, discarding stale or malformed shapes.
 * @param value - Browser storage entry.
 * @returns A validated bottom-docked preference suitable for viewport clamping.
 */
export function readChatPreference(value: unknown): ChatPreference {
  if (!value || typeof value !== 'object') return DEFAULT_CHAT_PREFERENCE
  const rawMode = ownField(value, 'mode')
  if (rawMode !== 'compact' && rawMode !== 'expanded' && rawMode !== 'hidden') return DEFAULT_CHAT_PREFERENCE
  const mode: ChatMode = rawMode === 'hidden' ? 'compact' : rawMode
  const rawAnchor = ownField(value, 'anchor')
  const hasGeometry = rawAnchor === 'left' || rawAnchor === 'center' || rawAnchor === 'right'
  const anchor: HorizontalAnchor = hasGeometry ? rawAnchor : 'center'
  return {
    mode,
    anchor,
    insetX: !hasGeometry || anchor === 'center'
      ? 0
      : Math.max(EDGE_MARGIN, finiteNonNegative(ownField(value, 'insetX'), EDGE_MARGIN)),
    width: hasGeometry ? finiteDimension(ownField(value, 'width'), MIN_PANEL_WIDTH, MAX_PANEL_WIDTH) : null,
    height: hasGeometry ? finiteDimension(ownField(value, 'height'), MIN_PANEL_HEIGHT, MAX_PANEL_HEIGHT) : null,
  }
}

/**
 * Resolve a preference into a bottom-docked, viewport-clamped rectangle in frame coordinates.
 * @param preference - Stored or active layout preference.
 * @param bounds - Current preview viewport bounds.
 * @returns Clamped left, top, width and height in CSS pixels.
 */
export function resolvePanelRect(preference: ChatPreference, bounds: ViewportBounds): PanelRect {
  const { minW, maxW, minH, maxH } = sizeLimits(bounds)
  const defaultH = Math.min(DEFAULT_PANEL_HEIGHT, Math.round(bounds.height - bounds.topClearance - DEFAULT_MARGIN))
  const width = Math.round(clamp(preference.width ?? DEFAULT_PANEL_WIDTH, minW, maxW))
  const height = Math.round(clamp(preference.height ?? defaultH, minH, maxH))
  const minLeft = bounds.start + EDGE_MARGIN
  const maxLeft = Math.max(minLeft, bounds.width - EDGE_MARGIN - width)
  const rawCenter = preference.anchor === 'center'
    ? bounds.start + (bounds.width - bounds.start) / 2
    : preference.anchor === 'left'
      ? bounds.start + preference.insetX
      : bounds.width - preference.insetX
  const rawLeft = rawCenter - width / 2
  const dockedTop = Math.max(bounds.topClearance, bounds.height - DEFAULT_MARGIN - height)
  return {
    left: Math.round(clamp(rawLeft, minLeft, maxLeft)),
    top: Math.round(dockedTop),
    width,
    height,
  }
}

/**
 * Compute damped upward resistance when pulling against the bottom docking tether during a drag.
 * @param upwardTravel - Positive upward pointer distance in CSS pixels.
 * @returns Damped lift in CSS pixels, capped at `BOTTOM_TETHER_MAX_LIFT`.
 */
export function dampedBottomLift(upwardTravel: number): number {
  if (upwardTravel <= 0) return 0
  return Math.round(BOTTOM_TETHER_MAX_LIFT * (1 - Math.exp(-upwardTravel / 90)))
}

/**
 * Translate a bottom-docked panel or launcher horizontally along the bottom rail with a subtle damped upward pull while dragging.
 * @param origin - Clamped rectangle captured when the drag began.
 * @param dx - Total horizontal pointer delta in CSS pixels.
 * @param dy - Total vertical pointer delta in CSS pixels (negative pulls upward against the bottom tether).
 * @param bounds - Current preview viewport bounds.
 * @returns Clamped rectangle during the live drag gesture.
 */
export function dragPanelRect(origin: PanelRect, dx: number, dy: number, bounds: ViewportBounds): PanelRect {
  const minLeft = bounds.start + EDGE_MARGIN
  const maxLeft = Math.max(minLeft, bounds.width - EDGE_MARGIN - origin.width)
  const dockedTop = Math.max(bounds.topClearance, bounds.height - DEFAULT_MARGIN - origin.height)
  const lift = dampedBottomLift(-dy)
  const top = Math.max(bounds.topClearance, dockedTop - lift)
  return {
    left: Math.round(clamp(origin.left + dx, minLeft, maxLeft)),
    top: Math.round(top),
    width: origin.width,
    height: origin.height,
  }
}

/**
 * Resize a bottom-docked panel from its top, left or right edges while keeping the bottom edge anchored.
 * @param origin - Rectangle captured when the resize gesture began.
 * @param edge - Active top or side handle.
 * @param dx - Total horizontal pointer travel since gesture start.
 * @param dy - Total vertical pointer travel since gesture start.
 * @param bounds - Current preview viewport bounds.
 * @returns Clamped bottom-docked resized rectangle.
 */
export function resizePanelRect(
  origin: PanelRect,
  edge: ResizeEdge,
  dx: number,
  dy: number,
  bounds: ViewportBounds,
): PanelRect {
  const { minW, maxW, minH, maxH } = sizeLimits(bounds)
  const minLeft = bounds.start + EDGE_MARGIN
  const maxRight = bounds.width - EDGE_MARGIN
  const minTop = bounds.topClearance
  const bottom = Math.min(bounds.height - DEFAULT_MARGIN, origin.top + origin.height)

  let left = origin.left
  let width = origin.width
  let height = origin.height
  let top = Math.max(minTop, bottom - height)

  if (edge.includes('w')) {
    const right = origin.left + origin.width
    const maxEdgeW = Math.min(maxW, Math.max(minW, right - minLeft))
    width = Math.round(clamp(origin.width - dx, minW, maxEdgeW))
    left = right - width
  } else if (edge.includes('e')) {
    const maxEdgeW = Math.min(maxW, Math.max(minW, maxRight - origin.left))
    width = Math.round(clamp(origin.width + dx, minW, maxEdgeW))
  }

  if (edge.includes('n')) {
    const maxEdgeH = Math.min(maxH, Math.max(minH, bottom - minTop))
    height = Math.round(clamp(origin.height - dy, minH, maxEdgeH))
    top = bottom - height
  }

  return { left, top, width, height }
}

/**
 * Commit a panel or launcher rectangle into a bottom-docked, anchor-relative preference with horizontal edge snap.
 * @param rect - Final surface rectangle in frame coordinates.
 * @param bounds - Current preview viewport bounds.
 * @param current - Existing preference whose mode and optional responsive size are preserved.
 * @param options - Whether to apply horizontal magnetic snap and whether to keep existing size settings.
 * @returns Updated bottom-docked preference ready for persistence.
 */
export function commitPanelRect(
  rect: PanelRect,
  bounds: ViewportBounds,
  current: ChatPreference,
  options: { readonly snap: boolean; readonly preserveSize: boolean },
): ChatPreference {
  const availWidth = Math.max(0, bounds.width - bounds.start)
  const viewportCenter = bounds.start + availWidth / 2
  const minLeft = bounds.start + EDGE_MARGIN
  const maxLeft = Math.max(minLeft, bounds.width - EDGE_MARGIN - rect.width)
  let left = clamp(Math.round(rect.left), minLeft, maxLeft)

  const distLeft = left - bounds.start
  const distRight = bounds.width - (left + rect.width)
  const center = left + rect.width / 2

  let anchor: HorizontalAnchor
  let insetX: number

  if (options.snap && Math.abs(center - viewportCenter) <= SNAP_THRESHOLD) {
    anchor = 'center'
    insetX = 0
  } else {
    if (options.snap) {
      if (distLeft <= EDGE_MARGIN + SNAP_THRESHOLD && distLeft <= distRight) {
        left = minLeft
      } else if (distRight <= EDGE_MARGIN + SNAP_THRESHOLD) {
        left = maxLeft
      }
    }
    const snappedCenter = Math.round(left + rect.width / 2)
    const centerFromLeft = Math.max(EDGE_MARGIN, snappedCenter - bounds.start)
    const centerFromRight = Math.max(EDGE_MARGIN, bounds.width - snappedCenter)
    if (centerFromLeft <= centerFromRight) {
      anchor = 'left'
      insetX = centerFromLeft
    } else {
      anchor = 'right'
      insetX = centerFromRight
    }
  }

  return {
    ...current,
    anchor,
    insetX,
    width: options.preserveSize ? current.width : Math.round(rect.width),
    height: options.preserveSize ? current.height : Math.round(rect.height),
  }
}
