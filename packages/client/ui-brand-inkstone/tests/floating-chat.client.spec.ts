/** Bottom-docked geometry, centered alignment, suction drag, resizing, magnetic snapping and storage validation. */
import { describe, expect, it } from 'vitest'
import {
  BOTTOM_TETHER_MAX_LIFT,
  commitPanelRect,
  dampedBottomLift,
  DEFAULT_CHAT_PREFERENCE,
  DEFAULT_MARGIN,
  DEFAULT_PANEL_WIDTH,
  dragPanelRect,
  EDGE_MARGIN,
  MAX_PANEL_WIDTH,
  MIN_PANEL_HEIGHT,
  MIN_PANEL_WIDTH,
  readChatPreference,
  resizePanelRect,
  resolvePanelRect,
  type ViewportBounds,
} from '../src/client/floating-chat/geometry.ts'

const DESKTOP: ViewportBounds = { start: 0, width: 1440, height: 900, topClearance: 56 }

describe('fullscreen conversation preferences', () => {
  it('starts with the centered resting default when storage is absent, outdated or malformed', () => {
    for (const value of [null, 'expanded', {}, { mode: 'old', anchor: 'left' }]) {
      expect(readChatPreference(value)).toEqual(DEFAULT_CHAT_PREFERENCE)
    }
  })

  it('migrates legacy x/y, insetY and removed hidden mode cleanly to bottom-docked geometry', () => {
    expect(readChatPreference({ mode: 'expanded', x: -40, y: 70, draft: 'other session' })).toEqual({
      ...DEFAULT_CHAT_PREFERENCE,
      mode: 'expanded',
    })
    expect(readChatPreference({
      mode: 'expanded',
      anchor: 'left',
      insetX: 32,
      insetY: 220,
      width: 520,
      height: 700,
      draft: 'ignored',
    })).toEqual({
      mode: 'expanded',
      anchor: 'left',
      insetX: EDGE_MARGIN,
      width: MIN_PANEL_WIDTH,
      height: 700,
    })
    expect(readChatPreference({
      mode: 'hidden',
      launcher: { left: 180, bottom: 220 },
      anchor: 'right',
      insetX: 400,
      width: 820,
      height: 700,
    })).toEqual({
      mode: 'compact',
      anchor: 'right',
      insetX: 400,
      width: 820,
      height: 700,
    })
  })

  it('clamps persisted dimensions and rejects negative or non-finite offsets', () => {
    expect(readChatPreference({
      mode: 'compact',
      anchor: 'right',
      insetX: -10,
      width: 1400,
      height: 100,
    })).toEqual({
      mode: 'compact',
      anchor: 'right',
      insetX: EDGE_MARGIN,
      width: MAX_PANEL_WIDTH,
      height: MIN_PANEL_HEIGHT,
    })
  })

  it('keeps the 540px capsule bottom-docked and syncs its center with the expanded panel without overwriting panel size', () => {
    const bounds = { ...DESKTOP, start: 260 }
    const origin = { left: 580, top: 844, width: 540, height: 36 }
    const dragged = dragPanelRect(origin, -100, -240, bounds)
    expect(dragged.left).toBe(480)
    expect(origin.top - dragged.top).toBeGreaterThan(0)
    expect(origin.top - dragged.top).toBeLessThanOrEqual(BOTTOM_TETHER_MAX_LIFT)

    const clampedLeft = dragPanelRect(origin, -800, -900, bounds)
    expect(clampedLeft.left).toBe(bounds.start + EDGE_MARGIN)
    const clampedRight = dragPanelRect(origin, 1600, 100, bounds)
    expect(clampedRight.left).toBe(bounds.width - EDGE_MARGIN - origin.width)
    expect(clampedRight.top).toBe(origin.top)

    const preference = { ...DEFAULT_CHAT_PREFERENCE, width: 820, height: 700 }
    const committed = commitPanelRect(dragged, bounds, preference, { snap: true, preserveSize: true })
    expect(committed).toEqual({
      mode: 'compact',
      anchor: 'left',
      insetX: 490,
      width: 820,
      height: 700,
    })
    const expanded = resolvePanelRect({ ...committed, mode: 'expanded' }, bounds)
    expect(expanded.left + expanded.width / 2).toBe(dragged.left + dragged.width / 2)
    expect(expanded.top + expanded.height).toBe(bounds.height - DEFAULT_MARGIN)
  })
})

describe('fullscreen conversation bottom-docked geometry', () => {
  it('resolves centered bottom placement by default and respects Windows sidebar start inset', () => {
    const rect = resolvePanelRect({ ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' }, DESKTOP)
    expect(rect.width).toBe(DEFAULT_PANEL_WIDTH)
    expect(rect.width).toBe(720)
    expect(rect.left).toBe(360)
    expect(rect.left + rect.width / 2).toBe(720)
    expect(rect.top + rect.height).toBe(DESKTOP.height - DEFAULT_MARGIN)

    const withSidebar: ViewportBounds = { start: 260, width: 1440, height: 900, topClearance: 56 }
    const centered = resolvePanelRect({ ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' }, withSidebar)
    expect(centered.left + centered.width / 2).toBe(850)
    expect(centered.left).toBe(490)
    expect(centered.top + centered.height).toBe(withSidebar.height - DEFAULT_MARGIN)
  })

  it('applies damped bottom suction during upward drag and clamps horizontal travel', () => {
    expect(dampedBottomLift(0)).toBe(0)
    expect(dampedBottomLift(-40)).toBe(0)
    expect(dampedBottomLift(40)).toBeGreaterThan(0)
    expect(dampedBottomLift(40)).toBeLessThan(BOTTOM_TETHER_MAX_LIFT)
    expect(dampedBottomLift(1000)).toBeLessThanOrEqual(BOTTOM_TETHER_MAX_LIFT)

    const origin = resolvePanelRect({ ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' }, DESKTOP)
    const pulledUpLeft = dragPanelRect(origin, -5000, -400, DESKTOP)
    expect(pulledUpLeft.left).toBe(EDGE_MARGIN)
    expect(origin.top - pulledUpLeft.top).toBeGreaterThan(0)
    expect(origin.top - pulledUpLeft.top).toBeLessThanOrEqual(BOTTOM_TETHER_MAX_LIFT)

    const pulledDownRight = dragPanelRect(origin, 5000, 300, DESKTOP)
    expect(pulledDownRight.left + pulledDownRight.width).toBe(DESKTOP.width - EDGE_MARGIN)
    expect(pulledDownRight.top).toBe(origin.top)
  })

  it('resizes from top and side edges while keeping the bottom edge anchored', () => {
    const origin = resolvePanelRect({ ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' }, DESKTOP)
    const grown = resizePanelRect(origin, 'ne', 80, -60, DESKTOP)
    expect(grown.width).toBe(origin.width + 80)
    expect(grown.height).toBe(origin.height + 60)
    expect(grown.left).toBe(origin.left)
    expect(grown.top + grown.height).toBe(DESKTOP.height - DEFAULT_MARGIN)

    const maxed = resizePanelRect(origin, 'e', 1000, 0, DESKTOP)
    expect(maxed.width).toBe(MAX_PANEL_WIDTH)

    const shrunk = resizePanelRect(grown, 'e', -500, 0, DESKTOP)
    expect(shrunk.width).toBe(MIN_PANEL_WIDTH)
    expect(shrunk.left).toBe(origin.left)
    expect(shrunk.top + shrunk.height).toBe(DESKTOP.height - DEFAULT_MARGIN)
  })

  it('snaps near horizontal edges and viewport center on drag commit and never persists non-bottom docking', () => {
    const base = { ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' as const }
    const nearLeft = { left: 26, top: 80, width: 720, height: 640 }
    const snappedLeft = commitPanelRect(nearLeft, DESKTOP, base, { snap: true, preserveSize: true })
    expect(snappedLeft).toEqual({
      mode: 'expanded',
      anchor: 'left',
      insetX: EDGE_MARGIN + 360,
      width: null,
      height: null,
    })

    const nearCenter = { left: 374, top: 80, width: 720, height: 640 }
    const snappedCenter = commitPanelRect(nearCenter, DESKTOP, base, { snap: true, preserveSize: true })
    expect(snappedCenter).toEqual({
      mode: 'expanded',
      anchor: 'center',
      insetX: 0,
      width: null,
      height: null,
    })

    const midPanel = { left: 120, top: 140, width: 840, height: 600 }
    const resized = commitPanelRect(midPanel, DESKTOP, base, { snap: false, preserveSize: false })
    expect(resized).toEqual({
      mode: 'expanded',
      anchor: 'left',
      insetX: 540,
      width: 840,
      height: 600,
    })
  })
})
