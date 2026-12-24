/** Bottom-docked geometry, suction drag, resizing, magnetic snapping and storage validation. */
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
  isCustomLayout,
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
  it('starts with the resting default when storage is absent, outdated or malformed', () => {
    for (const value of [null, 'expanded', {}, { mode: 'old', anchor: 'left' }]) {
      expect(readChatPreference(value)).toEqual(DEFAULT_CHAT_PREFERENCE)
    }
  })

  it('migrates legacy x/y and insetY records cleanly to bottom-docked geometry', () => {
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
      insetX: 32,
      width: 520,
      height: 700,
    })
  })

  it('clamps persisted dimensions and rejects negative or non-finite offsets', () => {
    expect(readChatPreference({
      mode: 'hidden',
      anchor: 'right',
      insetX: -10,
      width: 1200,
      height: 100,
    })).toEqual({
      mode: 'hidden',
      anchor: 'right',
      insetX: DEFAULT_MARGIN,
      width: MAX_PANEL_WIDTH,
      height: MIN_PANEL_HEIGHT,
    })
  })

  it('detects custom layouts when horizontal position or size diverges from default', () => {
    expect(isCustomLayout(DEFAULT_CHAT_PREFERENCE)).toBe(false)
    expect(isCustomLayout({ ...DEFAULT_CHAT_PREFERENCE, anchor: 'right' })).toBe(true)
    expect(isCustomLayout({ ...DEFAULT_CHAT_PREFERENCE, width: 600 })).toBe(true)
    expect(isCustomLayout({ ...DEFAULT_CHAT_PREFERENCE, insetX: 140 })).toBe(true)
  })
})

describe('fullscreen conversation bottom-docked geometry', () => {
  it('resolves bottom-left placement by default and respects Windows sidebar start inset', () => {
    const rect = resolvePanelRect({ ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' }, DESKTOP)
    expect(rect.width).toBe(DEFAULT_PANEL_WIDTH)
    expect(rect.width).toBe(528)
    expect(rect.left).toBe(DEFAULT_MARGIN)
    expect(rect.top + rect.height).toBe(DESKTOP.height - DEFAULT_MARGIN)

    const withSidebar: ViewportBounds = { start: 260, width: 1440, height: 900, topClearance: 56 }
    const leftAnchored = resolvePanelRect({ ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' }, withSidebar)
    expect(leftAnchored.left).toBe(280)
    expect(leftAnchored.top + leftAnchored.height).toBe(withSidebar.height - DEFAULT_MARGIN)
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

    const shrunk = resizePanelRect(origin, 'e', -500, 0, DESKTOP)
    expect(shrunk.width).toBe(MIN_PANEL_WIDTH)
    expect(shrunk.left).toBe(origin.left)
    expect(shrunk.top + shrunk.height).toBe(DESKTOP.height - DEFAULT_MARGIN)
  })

  it('snaps near horizontal edges on drag commit and never persists non-bottom docking', () => {
    const base = { ...DEFAULT_CHAT_PREFERENCE, mode: 'expanded' as const }
    const nearLeft = { left: 26, top: 80, width: 440, height: 640 }
    const snapped = commitPanelRect(nearLeft, DESKTOP, base, { snap: true, preserveSize: true })
    expect(snapped).toEqual({
      mode: 'expanded',
      anchor: 'left',
      insetX: DEFAULT_MARGIN,
      width: null,
      height: null,
    })

    const midPanel = { left: 320, top: 140, width: 540, height: 600 }
    const resized = commitPanelRect(midPanel, DESKTOP, base, { snap: false, preserveSize: false })
    expect(resized).toEqual({
      mode: 'expanded',
      anchor: 'left',
      insetX: 320,
      width: 540,
      height: 600,
    })
  })
})
