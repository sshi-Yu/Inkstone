/** Fullscreen preview bottom-docked floating conversation over the resident main panel. */
import {
  useCallback, useEffect, useLayoutEffect, useRef, useState,
  type ChangeEvent, type CSSProperties, type KeyboardEvent, type PointerEvent,
} from 'react'
import type {
  HocShare, HostObservable, InjectFace, PropsLocale, PropsRuntime, SlotMap,
} from '@deepseek-ai/dsh-client-ui-slots/client'
import {
  Button,
  IconChevronDownOutlineRegular,
  IconCloseOutlineRegular,
  IconPanelLeftOutlineRegular,
  IconRefreshOutlineRegular,
  StateDot,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import { InkstoneMark } from '../Brand.tsx'
import {
  commitPanelRect,
  DEFAULT_CHAT_PREFERENCE,
  DEFAULT_MARGIN,
  DEFAULT_PANEL_WIDTH,
  dragPanelRect,
  isCustomLayout,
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

type Gesture =
  | {
    readonly kind: 'drag'
    readonly pointerId: number
    readonly bounds: ViewportBounds
    readonly target: HTMLElement
    readonly startY: number
    lastX: number
    rect: PanelRect
    moved: boolean
  }
  | {
    readonly kind: 'resize'
    readonly edge: ResizeEdge
    readonly pointerId: number
    readonly bounds: ViewportBounds
    readonly target: HTMLElement
    readonly startX: number
    readonly startY: number
    readonly origin: PanelRect
    rect: PanelRect
    moved: boolean
  }

interface LiveLayout {
  readonly kind: 'drag' | 'resize'
  readonly rect: PanelRect
  readonly viewportHeight: number
}

interface PendingDraftInsert {
  readonly mode: 'append' | 'replace'
  readonly text: string
}

const CLOSE_DURATION_MS = 190
const SNAP_DURATION_MS = 220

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

function placeCaretAtEnd(editor: HTMLElement, selectAll: boolean): void {
  const selection = editor.ownerDocument.getSelection()
  if (selection === null) return
  const range = editor.ownerDocument.createRange()
  range.selectNodeContents(editor)
  if (!selectAll) range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

/**
 * Keep the editor, scrollport and pending interactions mounted through every presentation change.
 * @param props - Main panel outlet, layout state and per-window preferences.
 * @returns The unchanged main outlet or its bottom-docked floating presentation above the preview.
 */
export function FloatingChat({
  children, rightbarFullscreen, sessionId, useSession, useSessions, useInput, usePanelInfo, useTheme,
  useChatPreference, saveChat, t,
}: ChatProps) {
  const conversation = usePanelInfo(panel => panel.activePanelId === null)
  const active = rightbarFullscreen && conversation && sessionId !== undefined
  const preference = useChatPreference(value => value)
  const expanded = active && preference.mode === 'expanded'
  const hidden = preference.mode === 'hidden'
  const draft = useInput(input => active && !expanded ? input.draft.slice(0, 160) : '') ?? ''
  const trimmedDraft = draft.trim()
  const running = useSession(session => active && session.running)
  const sessionTitle = useSessions(snapshot => (
    expanded ? snapshot.byId[sessionId]?.title?.trim() ?? '' : ''
  ))

  const panel = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const focusRequested = useRef(false)
  const pendingInsert = useRef<PendingDraftInsert | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const frameId = useRef<number | null>(null)
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wasExpanded = useRef(expanded)

  const [live, setLive] = useState<LiveLayout | null>(null)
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

  useEffect(() => {
    if (!expanded) stopGesture()
  }, [expanded, stopGesture])

  const change = useCallback((mode: ChatPreference['mode'], requestFocus = true) => {
    focusRequested.current = requestFocus
    saveChat({ ...preference, mode })
  }, [preference, saveChat])

  const open = useCallback(() => { change('expanded', true) }, [change])
  const minimize = useCallback(() => { change('compact', true) }, [change])
  const minimizeSilently = useCallback(() => { change('compact', false) }, [change])
  const hide = useCallback(() => { change('hidden', true) }, [change])

  const dock = useCallback(() => {
    const button = panel.current?.ownerDocument.querySelector<HTMLButtonElement>('[data-sidebar-right-mode="push"]')
    button?.click()
  }, [])

  const reset = useCallback(() => {
    triggerSnap()
    saveChat({ ...DEFAULT_CHAT_PREFERENCE, mode: preference.mode })
  }, [preference.mode, saveChat, triggerSnap])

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
      const pending = pendingInsert.current
      pendingInsert.current = null
      if (pending !== null) {
        placeCaretAtEnd(editor, pending.mode === 'replace')
        editor.dispatchEvent(new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: pending.text,
          bubbles: true,
          cancelable: true,
        }))
      } else {
        placeCaretAtEnd(editor, false)
      }
      return
    }
    pendingInsert.current = null
    toggle.current?.focus({ preventScroll: true })
  }, [active, expanded, hidden])

  const onCompactInputChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const nextValue = event.target.value
    if (nextValue === draft) return
    pendingInsert.current = nextValue.startsWith(draft)
      ? { mode: 'append', text: nextValue.slice(draft.length) }
      : { mode: 'replace', text: nextValue }
    open()
  }

  const onCompactInputKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' || event.key === 'ArrowUp') {
      event.preventDefault()
      open()
    }
  }

  const scheduleLive = useCallback((next: LiveLayout) => {
    if (frameId.current !== null) cancelAnimationFrame(frameId.current)
    frameId.current = requestAnimationFrame(() => {
      frameId.current = null
      setLive(next)
    })
  }, [])

  const onDragStart = (event: PointerEvent<HTMLDivElement>): void => {
    const surface = panel.current
    if (surface === null || event.button !== 0 || gesture.current !== null) return
    const { bounds, rect } = measureSurface(surface)
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSnapping(false)
    gesture.current = {
      kind: 'drag',
      pointerId: event.pointerId,
      bounds,
      target: event.currentTarget,
      startY: event.clientY,
      lastX: event.clientX,
      rect,
      moved: false,
    }
    setLive({ kind: 'drag', rect, viewportHeight: bounds.height })
  }

  const onResizeStart = (edge: ResizeEdge) => (event: PointerEvent<HTMLDivElement>): void => {
    const surface = panel.current
    if (surface === null || event.button !== 0 || gesture.current !== null) return
    const { bounds, rect } = measureSurface(surface)
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSnapping(false)
    gesture.current = {
      kind: 'resize',
      edge,
      pointerId: event.pointerId,
      bounds,
      target: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      origin: rect,
      rect,
      moved: false,
    }
    setLive({ kind: 'resize', rect, viewportHeight: bounds.height })
  }

  const onGestureMove = (event: PointerEvent<HTMLDivElement>): void => {
    const current = gesture.current
    if (current === null || current.pointerId !== event.pointerId) return
    if (current.kind === 'drag') {
      const stepDx = event.clientX - current.lastX
      const totalDy = event.clientY - current.startY
      if (stepDx === 0 && totalDy === 0 && !current.moved) return
      current.lastX = event.clientX
      current.rect = dragPanelRect(current.rect, stepDx, totalDy, current.bounds)
      current.moved = true
      scheduleLive({ kind: 'drag', rect: current.rect, viewportHeight: current.bounds.height })
      return
    }
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    if (dx === 0 && dy === 0) return
    current.rect = resizePanelRect(current.origin, current.edge, dx, dy, current.bounds)
    current.moved = true
    scheduleLive({ kind: 'resize', rect: current.rect, viewportHeight: current.bounds.height })
  }

  const onGestureEnd = (event: PointerEvent<HTMLDivElement>): void => {
    const current = gesture.current
    if (current === null || current.pointerId !== event.pointerId) return
    let finalRect = current.rect
    let moved = current.moved
    if (current.kind === 'drag') {
      const stepDx = event.clientX - current.lastX
      const totalDy = event.clientY - current.startY
      if (stepDx !== 0 || totalDy !== 0) {
        finalRect = dragPanelRect(current.rect, stepDx, totalDy, current.bounds)
        moved = true
      }
    } else {
      const dx = event.clientX - current.startX
      const dy = event.clientY - current.startY
      if (dx !== 0 || dy !== 0) {
        finalRect = resizePanelRect(current.origin, current.edge, dx, dy, current.bounds)
        moved = true
      }
    }
    const { kind, bounds } = current
    stopGesture()
    if (!moved) return
    const next = commitPanelRect(finalRect, bounds, preference, {
      snap: kind === 'drag',
      preserveSize: kind === 'drag',
    })
    if (kind === 'drag') triggerSnap()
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
  const customLayout = isCustomLayout(preference)

  const panelStyle = panelVisible
    ? {
      '--ink-inset-x': `${preference.insetX}px`,
      '--ink-pref-w': `${preference.width ?? DEFAULT_PANEL_WIDTH}px`,
      ...(preference.height !== null ? { '--ink-pref-h': `${preference.height}px` } : {}),
      ...(live !== null ? {
        '--ink-live-left': `${live.rect.left}px`,
        '--ink-live-bottom': `${Math.max(DEFAULT_MARGIN, live.viewportHeight - live.rect.top - live.rect.height)}px`,
        '--ink-live-w': `${live.rect.width}px`,
        '--ink-live-h': `${live.rect.height}px`,
      } : {}),
    } as CSSProperties
    : undefined

  const launcherIcon = running
    ? <StateDot state="ongoing" size={hidden ? 16 : 14} />
    : <InkstoneMark size={hidden ? 20 : 18} useTheme={useTheme} />

  const emblemButton = (
    <button
      ref={toggle}
      data-ink-chat-toggle=""
      type="button"
      className={css.emblemButton}
      aria-label={t('open')}
      aria-expanded={false}
      onClick={open}
    >
      <span className={css.icon} data-running={running || undefined} data-draft={Boolean(trimmedDraft) || undefined}>
        {launcherIcon}
      </span>
    </button>
  )

  return (
    <div className={css.frame}>
      <div
        ref={panel}
        className={css.panel}
        data-ink-chat={active ? preference.mode : undefined}
        data-ink-panel={panelPhase}
        data-ink-anchor={panelVisible ? preference.anchor : undefined}
        data-ink-interacting={expanded && live !== null ? live.kind : undefined}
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
              onPointerDown={onDragStart}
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
            <div className={css.actions}>
              {customLayout && (
                <Tooltip label={t('reset')} portal>
                  <Button size="sm" className={css.barButton} aria-label={t('reset')} onClick={reset}>
                    <IconRefreshOutlineRegular size={14} />
                  </Button>
                </Tooltip>
              )}
              <Tooltip label={t('dock')} portal>
                <Button size="sm" className={css.barButton} aria-label={t('dock')} onClick={dock}>
                  <IconPanelLeftOutlineRegular size={15} />
                </Button>
              </Tooltip>
              <Tooltip label={t('minimize')} portal>
                <Button
                  ref={expanded ? toggle : undefined}
                  data-ink-chat-toggle={expanded ? '' : undefined}
                  size="sm"
                  className={css.barButton}
                  aria-label={t('minimize')}
                  onClick={minimize}
                >
                  <IconChevronDownOutlineRegular size={15} />
                </Button>
              </Tooltip>
            </div>
          </div>
        )}
        <div className={css.resident} inert={active && !expanded}>{children}</div>
        {expanded && RESIZE_HANDLES.map(({ edge, className }) => (
          <div
            key={edge}
            className={[css.resizeHandle, className].filter(Boolean).join(' ')}
            data-ink-chat-resize={edge}
            onPointerDown={onResizeStart(edge)}
            onPointerMove={onGestureMove}
            onPointerUp={onGestureEnd}
            onPointerCancel={stopGesture}
            onLostPointerCapture={stopGesture}
          />
        ))}
      </div>
      {active && (
        <div
          ref={launcherRef}
          className={css.launcher}
          data-ink-launcher={expanded ? 'away' : (hidden ? 'hidden' : 'compact')}
          inert={expanded || undefined}
          aria-hidden={expanded || undefined}
        >
          {hidden ? <Tooltip label={t('open')} portal>{emblemButton}</Tooltip> : emblemButton}
          <div className={css.compactBody} inert={hidden || undefined} aria-hidden={hidden || undefined}>
            <input
              type="text"
              className={css.compactInput}
              data-ink-chat-input=""
              aria-label={t('inputLabel')}
              value={draft}
              placeholder={running ? t('running') : t('placeholder')}
              onClick={open}
              onChange={onCompactInputChange}
              onKeyDown={onCompactInputKeyDown}
            />
            <Tooltip label={t('hide')} portal>
              <button
                type="button"
                className={css.hideButton}
                aria-label={t('hide')}
                onClick={hide}
              >
                <IconCloseOutlineRegular size={13} />
              </button>
            </Tooltip>
          </div>
        </div>
      )}
    </div>
  )
}
