/** Fullscreen preview bottom-docked floating conversation over the resident main panel. */
import {
  useCallback, useEffect, useLayoutEffect, useRef, useState,
  type CSSProperties, type KeyboardEvent, type PointerEvent,
} from 'react'
import type { ChatNode, ChatSnapshot } from '@deepseek-ai/dsh-client-ui-chat/client'
import type {
  HocShare, HostObservable, InjectFace, PropsLocale, PropsRuntime, SlotMap,
} from '@deepseek-ai/dsh-client-ui-slots/client'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { InkstoneMark } from '../Brand.tsx'
import {
  commitPanelRect,
  DEFAULT_CHAT_PREFERENCE,
  DEFAULT_MARGIN,
  DEFAULT_PANEL_WIDTH,
  dragPanelRect,
  EDGE_MARGIN,
  resizePanelRect,
  type ChatPreference,
  type PanelRect,
  type ResizeEdge,
  type ViewportBounds,
} from './geometry.ts'
import css from './FloatingChat.module.css'

interface ChatInjected {
  readonly hooks: { readonly chatPreference: HostObservable<ChatPreference> }
  saveChat(preference: ChatPreference): void
}

type ChatProps =
  & PropsRuntime<'shell.main.frame'>
  & HocShare<SlotMap['shell.main.frame']>
  & PropsLocale<'ink.chat'>
  & InjectFace<ChatInjected>

type Interaction =
  | { readonly kind: 'drag' }
  | { readonly kind: 'resize'; readonly edge: ResizeEdge }
  | { readonly kind: 'launcher' }

type Gesture = Interaction & {
  readonly pointerId: number
  readonly bounds: ViewportBounds
  readonly target: HTMLElement
  readonly startX: number
  readonly startY: number
  readonly origin: PanelRect
  moved: boolean
}

interface LiveGesture {
  readonly kind: 'drag' | 'resize' | 'launcher'
  readonly rect: PanelRect
  readonly viewportHeight: number
}

const CLOSE_DURATION_MS = 190
const SNAP_DURATION_MS = 220
const DRAG_THRESHOLD = 4

const OVERLAY_SELECTOR = [
  '[role="menu"]',
  '[role="listbox"]',
  '[role="dialog"]',
  '[role="tooltip"]',
  '[data-menu-material]',
  '[data-menu-backing]',
  '[data-shortcut-modal]',
].join(', ')

const OPEN_OVERLAY_SELECTOR = [
  '[data-menu-material]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="dialog"][aria-modal="true"]',
].join(', ')

const RESIZE_HANDLES: ReadonlyArray<{ readonly edge: ResizeEdge; readonly className: string | undefined }> = [
  { edge: 'n', className: css.resizeN },
  { edge: 'e', className: css.resizeE },
  { edge: 'w', className: css.resizeW },
  { edge: 'nw', className: css.resizeNW },
  { edge: 'ne', className: css.resizeNE },
]

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function measureSurface(surface: HTMLElement): { bounds: ViewportBounds; rect: PanelRect } {
  const viewport = surface.offsetParent instanceof HTMLElement
    ? surface.offsetParent
    : surface.ownerDocument.documentElement
  const surfaceBox = surface.getBoundingClientRect()
  const hostBox = viewport.getBoundingClientRect()
  const computed = getComputedStyle(surface)
  const start = Number.parseFloat(computed.getPropertyValue('--dsh-windows-sidebar-width')) || 0
  const clearance = Number.parseFloat(computed.getPropertyValue('--dsh-frame-top-clearance')) || 0
  return {
    bounds: {
      start,
      width: viewport.clientWidth,
      height: viewport.clientHeight,
      topClearance: Math.max(56, Math.round(clearance) + 12),
    },
    rect: {
      left: Math.round(surfaceBox.left - hostBox.left),
      top: Math.round(surfaceBox.top - hostBox.top),
      width: Math.round(surfaceBox.width),
      height: Math.round(surfaceBox.height),
    },
  }
}

function latestOutput(chat: ChatSnapshot | undefined) {
  const turn = chat?.navigation.items().at(-1)?.turn
  if (!chat || turn === undefined) return
  const keys = chat.locations.getTurn(turn)
  for (let index = keys.length - 1; index >= 0; index--) {
    const key = keys[index]
    if (key === undefined) continue
    const node = chat.nodes.get(key) as ChatNode | undefined
    if (node?.kind !== 'assistant-step' || node.visibility !== 'visible') continue
    for (let blockIndex = node.data.blocks.length - 1; blockIndex >= 0; blockIndex--) {
      const block = node.data.blocks[blockIndex]
      if (block?.kind === 'text' && block.text.trim() !== '') return block
    }
  }
}

function gestureLayout(current: Gesture, event: PointerEvent<HTMLElement>): LiveGesture {
  const dx = event.clientX - current.startX
  const dy = event.clientY - current.startY
  const { origin, bounds } = current
  if (current.kind === 'launcher') {
    current.moved ||= Math.hypot(dx, dy) >= DRAG_THRESHOLD
    return {
      kind: 'launcher',
      rect: dragPanelRect(origin, dx, dy, bounds),
      viewportHeight: bounds.height,
    }
  }
  current.moved ||= dx !== 0 || dy !== 0
  const rect = current.kind === 'drag'
    ? dragPanelRect(origin, dx, dy, bounds)
    : resizePanelRect(origin, current.edge, dx, dy, bounds)
  return { kind: current.kind, rect, viewportHeight: bounds.height }
}

function placeCaretAtEnd(editor: HTMLElement): void {
  const selection = editor.ownerDocument.getSelection()
  if (selection === null) return
  const range = editor.ownerDocument.createRange()
  range.selectNodeContents(editor)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

/**
 * Keep the editor, scrollport and pending interactions mounted through every presentation change.
 * @param props - Main panel outlet, layout state and per-window preferences.
 * @returns The unchanged main outlet or its bottom-docked floating presentation above the preview.
 */
export function FloatingChat({
  children, rightbarFullscreen, sessionId, useSession, useSessions, useConversation, usePanelInfo, useTheme,
  useChatPreference, saveChat, t,
}: ChatProps) {
  const conversation = usePanelInfo(panel => panel.activePanelId === null)
  const active = rightbarFullscreen && conversation && sessionId !== undefined
  const preference = useChatPreference(value => value)
  const expanded = active && preference.mode === 'expanded'
  const output = useConversation(snapshot => active && !expanded ? latestOutput(snapshot.views.get('chat')) : undefined)
  const running = useSession(session => active && session.running)
  const sessionTitle = useSessions(snapshot => (
    expanded ? snapshot.byId[sessionId]?.title?.trim() ?? '' : ''
  ))

  const panel = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const focusRequested = useRef(false)
  const dragged = useRef(false)
  const gesture = useRef<Gesture | null>(null)
  const frameId = useRef<number | null>(null)
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wasExpanded = useRef(expanded)

  const [live, setLive] = useState<LiveGesture | null>(null)
  const movingLauncher = live?.kind === 'launcher'
  const [snapping, setSnapping] = useState(false)
  const [closing, setClosing] = useState(false)

  const triggerSnap = useCallback(() => {
    if (snapTimer.current !== null) clearTimeout(snapTimer.current)
    setSnapping(true)
    snapTimer.current = setTimeout(() => {
      snapTimer.current = null
      setSnapping(false)
    }, SNAP_DURATION_MS)
  }, [])

  const clearClosing = useCallback(() => {
    if (closeTimer.current !== null) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    setClosing(false)
  }, [])

  const stopGesture = useCallback(() => {
    if (frameId.current !== null) {
      cancelAnimationFrame(frameId.current)
      frameId.current = null
    }
    const current = gesture.current
    gesture.current = null
    if (current !== null && current.target.hasPointerCapture(current.pointerId)) {
      current.target.releasePointerCapture(current.pointerId)
    }
    setLive(null)
  }, [])

  useEffect(() => () => {
    stopGesture()
    if (snapTimer.current !== null) {
      clearTimeout(snapTimer.current)
      snapTimer.current = null
    }
    if (closeTimer.current !== null) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }, [stopGesture])

  useLayoutEffect(() => {
    const previouslyExpanded = wasExpanded.current
    wasExpanded.current = expanded
    if (expanded || !active) {
      clearClosing()
      return
    }
    if (previouslyExpanded && !prefersReducedMotion()) {
      setClosing(true)
      if (closeTimer.current !== null) clearTimeout(closeTimer.current)
      closeTimer.current = setTimeout(() => {
        closeTimer.current = null
        setClosing(false)
      }, CLOSE_DURATION_MS)
    }
  }, [active, clearClosing, expanded])

  useEffect(() => stopGesture, [active, expanded, sessionId, stopGesture])

  const change = useCallback((mode: ChatPreference['mode'], requestFocus = true) => {
    focusRequested.current = requestFocus
    saveChat({ ...preference, mode })
  }, [preference, saveChat])

  const minimize = useCallback(() => { change('compact', true) }, [change])
  const minimizeSilently = useCallback(() => { change('compact', false) }, [change])

  const reset = useCallback(() => {
    triggerSnap()
    saveChat({ ...preference, ...DEFAULT_CHAT_PREFERENCE, mode: preference.mode })
  }, [preference, saveChat, triggerSnap])

  // Auto-minimize when the user clicks outside the expanded floating panel (ignoring portalled overlays).
  useEffect(() => {
    if (!expanded) return
    const onOutsidePointerDown = (event: globalThis.PointerEvent): void => {
      if (gesture.current !== null) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      const target = event.target
      if (!(target instanceof Element)) return
      if (panel.current?.contains(target) || launcherRef.current?.contains(target)) return
      if (target.closest(OVERLAY_SELECTOR) !== null) return
      if (target.ownerDocument.querySelector(OPEN_OVERLAY_SELECTOR) !== null) return
      minimizeSilently()
    }
    document.addEventListener('pointerdown', onOutsidePointerDown)
    return () => { document.removeEventListener('pointerdown', onOutsidePointerDown) }
  }, [expanded, minimizeSilently])

  useEffect(() => {
    if (!focusRequested.current) return
    focusRequested.current = false
    if (!active) return
    const editor = expanded
      ? panel.current?.querySelector<HTMLElement>('[data-conversation-variant="main"] [data-composer-input][contenteditable="true"]')
      : null
    if (editor && !editor.closest('[inert]') && editor.checkVisibility()) {
      editor.focus({ preventScroll: true })
      placeCaretAtEnd(editor)
      return
    }
    launcherRef.current?.focus({ preventScroll: true })
  }, [active, expanded])

  const scheduleLive = useCallback((next: LiveGesture) => {
    if (frameId.current !== null) cancelAnimationFrame(frameId.current)
    frameId.current = requestAnimationFrame(() => {
      frameId.current = null
      setLive(next)
    })
  }, [])

  const startGesture = (event: PointerEvent<HTMLElement>, interaction: Interaction): void => {
    const surface = interaction.kind === 'launcher' ? event.currentTarget : panel.current
    if (surface === null || event.button !== 0 || gesture.current !== null) return
    const { bounds, rect } = measureSurface(surface)
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSnapping(false)
    dragged.current = false
    gesture.current = {
      ...interaction,
      pointerId: event.pointerId,
      bounds,
      target: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      origin: rect,
      moved: false,
    }
    if (interaction.kind !== 'launcher') setLive(gestureLayout(gesture.current, event))
  }

  const onGestureMove = (event: PointerEvent<HTMLElement>): void => {
    const current = gesture.current
    if (current === null || current.pointerId !== event.pointerId) return
    const next = gestureLayout(current, event)
    if (current.moved) scheduleLive(next)
  }

  const onGestureEnd = (event: PointerEvent<HTMLElement>): void => {
    const current = gesture.current
    if (current === null || current.pointerId !== event.pointerId) return
    const final = gestureLayout(current, event)
    stopGesture()
    if (!current.moved) return
    if (final.kind === 'launcher') dragged.current = true
    const snappingDrag = final.kind === 'drag' || final.kind === 'launcher'
    const next = commitPanelRect(final.rect, current.bounds, preference, {
      snap: snappingDrag,
      preserveSize: snappingDrag,
    })
    if (snappingDrag) triggerSnap()
    saveChat(next)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target
    if (
      !expanded || event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing
      || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
    ) return
    if (!(target instanceof Element) || !event.currentTarget.contains(target)) return
    if (target.closest('[role="dialog"], [role="menu"], [role="listbox"], [data-approval-key]')) return
    if (running && target.closest('[data-conversation-region]')) return
    event.preventDefault()
    event.stopPropagation()
    minimize()
  }

  const panelVisible = expanded || (active && closing)
  const panelPhase = expanded ? 'open' : (active && closing ? 'closing' : undefined)
  const launcherStyle = {
    '--ink-inset-x': `${preference.insetX}px`,
    '--ink-edge-margin': `${EDGE_MARGIN}px`,
    ...(movingLauncher ? {
      '--ink-live-left': `${live.rect.left}px`,
      '--ink-live-bottom': `${Math.max(DEFAULT_MARGIN, live.viewportHeight - live.rect.top - live.rect.height)}px`,
    } : {}),
  } as CSSProperties

  const panelStyle = panelVisible
    ? {
      '--ink-inset-x': `${preference.insetX}px`,
      '--ink-pref-w': `${preference.width ?? DEFAULT_PANEL_WIDTH}px`,
      '--ink-edge-margin': `${EDGE_MARGIN}px`,
      ...(preference.height !== null ? { '--ink-pref-h': `${preference.height}px` } : {}),
      ...(live !== null && !movingLauncher ? {
        '--ink-live-left': `${live.rect.left}px`,
        '--ink-live-bottom': `${Math.max(DEFAULT_MARGIN, live.viewportHeight - live.rect.top - live.rect.height)}px`,
        '--ink-live-w': `${live.rect.width}px`,
        '--ink-live-h': `${live.rect.height}px`,
      } : {}),
    } as CSSProperties
    : undefined

  const preview = output?.text.trim().slice(0, 256) || (running ? t('running') : t('open'))

  return (
    <div className={css.frame}>
      <div
        ref={panel}
        className={css.panel}
        data-ink-chat={active ? preference.mode : undefined}
        data-ink-panel={panelPhase}
        data-ink-anchor={panelVisible ? preference.anchor : undefined}
        data-ink-interacting={expanded && live !== null && !movingLauncher ? live.kind : undefined}
        data-ink-snapping={expanded && snapping ? '' : undefined}
        data-window-drag-exclude={expanded || undefined}
        style={panelStyle}
        onKeyDown={expanded ? onKeyDown : undefined}
      >
        {panelVisible && (
          <div className={css.bar}>
            <div
              className={css.dragArea}
              data-ink-chat-grip=""
              title={t('move')}
              onPointerDown={(event) => { startGesture(event, { kind: 'drag' }) }}
              onPointerMove={onGestureMove}
              onPointerUp={onGestureEnd}
              onPointerCancel={stopGesture}
              onLostPointerCapture={stopGesture}
              onDoubleClick={reset}
            >
              <span className={css.dragIndicator} aria-hidden="true" />
              <span className={css.titleIcon} data-running={running || undefined} aria-hidden="true">
                {running ? <StateDot state="ongoing" size={14} /> : <InkstoneMark size={16} useTheme={useTheme} />}
              </span>
              <span className={css.title}>{sessionTitle || t('title')}</span>
            </div>
          </div>
        )}
        <div className={css.resident} inert={active && !expanded}>{children}</div>
        {expanded && RESIZE_HANDLES.map(({ edge, className }) => (
          <div
            key={edge}
            className={[css.resizeHandle, className].filter(Boolean).join(' ')}
            data-ink-chat-resize={edge}
            onPointerDown={(event) => { startGesture(event, { kind: 'resize', edge }) }}
            onPointerMove={onGestureMove}
            onPointerUp={onGestureEnd}
            onPointerCancel={stopGesture}
            onLostPointerCapture={stopGesture}
          />
        ))}
      </div>
      {active && (
        <button
          ref={launcherRef}
          type="button"
          className={css.launcher}
          style={launcherStyle}
          data-ink-chat-toggle=""
          data-ink-launcher={expanded ? 'away' : 'compact'}
          data-ink-anchor={preference.anchor}
          data-ink-running={running || undefined}
          data-ink-interacting={movingLauncher ? 'drag' : undefined}
          data-ink-snapping={!expanded && snapping ? '' : undefined}
          data-window-drag-exclude=""
          tabIndex={expanded ? -1 : 0}
          aria-label={t('open')}
          aria-description={preview}
          aria-expanded={expanded}
          aria-hidden={expanded || undefined}
          onPointerDown={(event) => { startGesture(event, { kind: 'launcher' }) }}
          onPointerMove={onGestureMove}
          onPointerUp={onGestureEnd}
          onPointerCancel={stopGesture}
          onLostPointerCapture={stopGesture}
          onClick={(event) => {
            if (event.detail !== 0 && dragged.current) return
            change(expanded ? 'compact' : 'expanded')
          }}
        >
          <span className={css.icon} aria-hidden="true">
            <InkstoneMark size={16} useTheme={useTheme} />
          </span>
          <span className={css.output} data-ink-chat-output="">{preview}</span>
          {running && (
            <span className={css.status} data-ink-chat-loading="" aria-hidden="true">
              <StateDot state="ongoing" size={14} />
            </span>
          )}
        </button>
      )}
    </div>
  )
}
