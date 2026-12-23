/**
 * The review tab: one turn's changed files behind a file selector, with the
 * selected file's turn-start and turn-end comparison drawn unified or side by
 * side, wrapped or scrolling, and controls to open the file itself.
 */
import { selectSessionDirectory } from '@deepseek-ai/dsh-api-session-controller/client/directories'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  IconChevronDownOutlineRegular, IconChevronLeftOutlineRegular, IconChevronRightOutlineRegular, IconChevronUpOutlineRegular,
  IconCompareSplitOutlineRegular, IconInspectOutlineRegular,
  IconNowrapFillRegular, IconWrapFillRegular, Menu, PathLabel, Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRenderSlots, PropsRuntime, PropsStore } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import { fileAddressFor, resolveWorkspacePath } from '@deepseek-ai/dsh-util-workspace-path'
import type { WorkspaceChangedFile } from '@deepseek-ai/dsh-workspace-changes/types'
import { changedFileUrl, changesDiffUrl, changesSummaryUrl, parseChangesReviewAddress } from '../changes.ts'
import type { ChangesDiffStore } from './changes-diff.ts'
import type { ChangesSummaryStore } from './changes-summary.ts'
import type { PresentedOpenController } from './present-open.ts'
import type { ChangesReviewParams } from './review-definition.ts'
import type { createReviewStore } from './review-store.ts'
import type { NS } from './locales.ts'
import { FileDiff, renderedHunks } from './FileDiff.tsx'
import diffCss from './FileDiff.module.css'
import css from './ReviewTab.module.css'

const GROUPED = new Intl.NumberFormat('en-US')

/** Summary and comparison reads, desktop metadata, and the native open supplied by the plugin. */
export interface ReviewInjected {
  hooks: {
    changesSummary: ObservableSnapshot<ReturnType<ChangesSummaryStore['state']['getSnapshot']>>
    changesDiff: ObservableSnapshot<ReturnType<ChangesDiffStore['state']['getSnapshot']>>
    presentedOpen: ObservableSnapshot<ReturnType<PresentedOpenController['state']['getSnapshot']>>
    presentedHost: ObservableSnapshot<ReturnType<PresentedOpenController['host']['getSnapshot']>>
  }
  loadChangesSummary: ChangesSummaryStore['load']
  loadChangesDiff: ChangesDiffStore['load']
  reloadPresentedHost: PresentedOpenController['loadHost']
  openChanged: PresentedOpenController['openChanged']
}

/** The body's composed props: the tab it draws, its store, its injected face, and its copy. */
export type ReviewTabProps = PropsRuntime<'sidebar.right.pane.tab'> & PropsStore<ReturnType<typeof createReviewStore>>
  & InjectFace<ReviewInjected> & PropsLocale<typeof NS> & PropsRenderSlots<'deliverables.review.file.actions'>

/** The file index a navigation names, when it names one. */
function navigatedIndex(params: unknown): number | undefined {
  const index = (params as ChangesReviewParams | undefined)?.index
  return typeof index === 'number' && Number.isSafeInteger(index) && index >= 0 ? index : undefined
}

/** Added and deleted line counts in the card's colors. */
function Counts({ file, t }: { file: WorkspaceChangedFile } & PropsLocale<typeof NS>): ReactNode {
  if (file.binary === true) return <span className={css.label}>{t('changes.binary')}</span>
  if (file.oversized === true) return <span className={css.label}>{t('changes.oversized')}</span>
  return <>
    <span className={css.added}>{t('changes.added', { count: GROUPED.format(file.added) })}</span>
    <span className={css.deleted}>{t('changes.deleted', { count: GROUPED.format(file.deleted) })}</span>
  </>
}

/**
 * The review type's body, registered under `sidebar.right.pane.tab` as `changes-review`.
 * @param props - composed slot props.
 * @returns the selected file's comparison behind the file selector, or the state that stands in for it.
 */
export function ReviewTab({
  useTabInfo, sessionId, useSessions, useStore, actions, useChangesSummary, useChangesDiff, usePresentedOpen, usePresentedHost,
  loadChangesSummary, loadChangesDiff, reloadPresentedHost, openChanged, t, renderSlot,
}: ReviewTabProps): ReactNode {
  const { tab } = useTabInfo()
  const { navigation, signal } = tab
  const coordinates = useMemo(() => parseChangesReviewAddress(tab.contentId), [tab.contentId])
  if (coordinates === undefined) throw new Error(`ui-deliverables: not a review address "${tab.contentId}"`)
  const { seq } = coordinates
  const cwd = useSessions(sessions => selectSessionDirectory(sessions, sessionId))
  const summary = useChangesSummary(value => value[changesSummaryUrl(sessionId, seq)])
  const state = useStore(store => store.byTab[tab.id])
  const host = usePresentedHost(value => value)
  // Every navigation to this tab applies its file index once; the first one seeds the tab's choices.
  useEffect(() => {
    if (state?.navigated === navigation.revision) return
    actions.navigated(tab.id, navigation.revision, navigatedIndex(navigation.params) ?? state?.index ?? 0)
  }, [state, navigation.revision, navigation.params, actions, tab.id])
  useEffect(() => {
    const forget = (): void => { actions.forget(tab.id) }
    signal.addEventListener('abort', forget, { once: true })
    return () => { signal.removeEventListener('abort', forget) }
  }, [signal, actions, tab.id])
  useEffect(() => {
    if (summary === undefined) void loadChangesSummary(sessionId, seq)
  }, [summary, sessionId, seq, loadChangesSummary])
  useEffect(() => {
    if (host === null) void reloadPresentedHost()
  }, [host, reloadPresentedHost])
  const files = typeof summary === 'object' ? summary.files : []
  // Listed paths are relative to the directory the turn started in, which the Session may have left since.
  const turnCwd = typeof summary === 'object' ? summary.cwd : undefined
  // A navigated index the summary does not list falls back to the first file.
  const index = state !== undefined && files[state.index] !== undefined ? state.index : 0
  const file = files[index]
  const diffState = useChangesDiff(value => file === undefined ? undefined : value[changesDiffUrl(sessionId, seq, index)])
  useEffect(() => {
    if (file !== undefined && diffState === undefined) void loadChangesDiff(sessionId, seq, index)
  }, [file, diffState, sessionId, seq, index, loadChangesDiff])
  const phase = usePresentedOpen(value => file === undefined ? undefined : value[changedFileUrl(sessionId, seq, index)])
  const [menuOpen, setMenuOpen] = useState(false)
  const split = state?.split === true
  const wrap = state?.wrap === true
  const native = host !== null && host !== 'error' && host.available && phase !== 'nativeUnavailable'
  const summaryState = summary === undefined || summary === 'loading' ? 'loading' : summary === 'missing' ? 'missing' : 'ready'
  const closeMenu = useCallback((): void => { setMenuOpen(false) }, [])
  const multiple = files.length > 1
  const hunkCount = useMemo(() => typeof diffState === 'object' && diffState.kind === 'text' && diffState.hunks.length > 1
    ? renderedHunks(diffState.hunks).hunks.length : 0, [diffState])
  const comparison = useRef<HTMLDivElement | null>(null)
  const lastJump = useRef<{ index: number; top: number } | undefined>(undefined)
  const jump = (step: -1 | 1): void => {
    const view = comparison.current
    if (!view) return
    const sides = [...view.querySelectorAll<HTMLElement>('[data-diff-side]')]
    const primary = sides[0] ?? view
    const headers = [...primary.querySelectorAll<HTMLElement>('[data-diff-hunk-header]')]
    const origin = primary.getBoundingClientRect().top
    const offsets = headers.map(header => header.getBoundingClientRect().top - origin)
    const previous = lastJump.current
    const current = previous?.top === primary.scrollTop ? previous.index
      : primary.scrollTop === 0 ? 0 : Math.max(0, offsets.findLastIndex(offset => offset <= 1))
    const target = (current + step + headers.length) % headers.length
    const offset = offsets[target]
    if (offset === undefined) return
    const top = target === 0 ? 0 : primary.scrollTop + offset
    for (const pane of sides.length ? sides : [view]) {
      pane.scrollTop = top
      pane.querySelector('[data-review-target]')?.removeAttribute('data-review-target')
      pane.querySelectorAll('[data-diff-hunk-header]')[target]?.setAttribute('data-review-target', '')
    }
    lastJump.current = { index: target, top: primary.scrollTop }
  }
  const positions = useRef(new Map<number, { top: number; left: number }[]>())
  const rememberView = useCallback((view: HTMLDivElement | null) => {
    if (view === null) return
    comparison.current = view
    const elements = [view, ...view.querySelectorAll<HTMLElement>('[data-diff-side]')]
    const saved = positions.current.get(index)
    elements.forEach((element, at) => {
      const offset = saved?.[at]
      if (offset === undefined) return
      element.scrollTop = offset.top
      element.scrollLeft = offset.left
    })
    return () => {
      comparison.current = null
      lastJump.current = undefined
      positions.current.set(index, elements.map(element => ({ top: element.scrollTop, left: element.scrollLeft })))
    }
  }, [index, split, wrap])
  const selectFile = useCallback((id: string): void => {
    actions.selected(tab.id, Number(id))
    setMenuOpen(false)
  }, [actions, tab.id])
  const retryDiff = useCallback((): void => { void loadChangesDiff(sessionId, seq, index) }, [loadChangesDiff, sessionId, seq, index])
  return (
    <div className={`${diffCss.root} ${css.root}`} data-changes-review data-review-state={summaryState}>
      <div className={css.toolbar}>
        {file === undefined
          ? <span className={css.selectorLabel}>{t('review.title', { turn: String(coordinates.turn) })}</span>
          : <Menu className={css.selector} open={menuOpen} autoFocus portal align="start" dense onClose={closeMenu}
            anchor={<button type="button" className={css.selectorButton} aria-haspopup="menu" aria-expanded={menuOpen}
              aria-label={t('review.selectFile')} title={file.display} data-review-file={file.path}
              aria-description={multiple ? `${file.display} · ${index + 1}/${files.length}` : file.display}
              aria-keyshortcuts={multiple ? 'ArrowLeft ArrowRight Home End' : undefined}
              onKeyDown={(event) => {
                if (menuOpen || !multiple || event.defaultPrevented || event.nativeEvent.isComposing) return
                if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
                let next: number
                switch (event.key) {
                  case 'ArrowLeft': next = index - 1; break
                  case 'ArrowRight': next = index + 1; break
                  case 'Home': next = 0; break
                  case 'End': next = files.length - 1; break
                  default: return
                }
                event.preventDefault()
                if (next !== index && files[next] !== undefined) actions.selected(tab.id, next)
              }}
              onClick={() => { setMenuOpen(value => !value) }}>
              <PathLabel path={file.display} />
              <IconChevronDownOutlineRegular size={12} />
            </button>}
            items={files.map((entry, at) => ({ id: String(at), label: <span className={css.item}>
              <span className={css.itemPath}>{entry.display}</span>
              <span className={css.itemCounts}><Counts file={entry} t={t} /></span>
            </span> }))}
            selectedId={String(index)}
            onSelect={selectFile} />}
        {file !== undefined && <span className={css.counts}><Counts file={file} t={t} /></span>}
        {multiple && <span className={css.navigation}>
          <Tooltip label={t('review.previousFile')} side="bottom" delayMs={500}>
            <button type="button" className={css.step} aria-label={t('review.previousFile')} disabled={index === 0}
              onClick={() => { actions.selected(tab.id, index - 1) }}>
              <IconChevronLeftOutlineRegular size={14} />
            </button>
          </Tooltip>
          <span className={css.position} aria-live="polite" aria-atomic="true">{index + 1}/{files.length}</span>
          <Tooltip label={t('review.nextFile')} side="bottom" delayMs={500}>
            <button type="button" className={css.step} aria-label={t('review.nextFile')} disabled={index === files.length - 1}
              onClick={() => { actions.selected(tab.id, index + 1) }}>
              <IconChevronRightOutlineRegular size={14} />
            </button>
          </Tooltip>
        </span>}
        <span className={css.tools}>
          {hunkCount > 1 && <>
            <Tooltip label={t('review.previousChange')} side="bottom" delayMs={500}>
              <button type="button" className={css.step} aria-label={t('review.previousChange')} onClick={() => { jump(-1) }}>
                <IconChevronUpOutlineRegular size={14} />
              </button>
            </Tooltip>
            <Tooltip label={t('review.nextChange')} side="bottom" delayMs={500}>
              <button type="button" className={css.step} aria-label={t('review.nextChange')} onClick={() => { jump(1) }}>
                <IconChevronDownOutlineRegular size={14} />
              </button>
            </Tooltip>
          </>}
          <Tooltip label={t(split ? 'review.unified' : 'review.split')} side="bottom" delayMs={500}>
            <button type="button" className={css.tool} aria-pressed={split} aria-label={t('review.splitAria')} data-review-tool="split"
              onClick={() => { actions.toggledSplit(tab.id) }}>
              <IconCompareSplitOutlineRegular className={css.compareIcon} />
            </button>
          </Tooltip>
          <Tooltip label={t(wrap ? 'review.nowrap' : 'review.wrap')} side="bottom" delayMs={500}>
            <button type="button" className={css.tool} aria-pressed={wrap} aria-label={t('review.wrapAria')} data-review-tool="wrap"
              onClick={() => { actions.toggledWrap(tab.id) }}>
              {wrap ? <IconNowrapFillRegular /> : <IconWrapFillRegular />}
            </button>
          </Tooltip>
          {file !== undefined && <Tooltip label={t('review.openFile')} side="bottom" delayMs={500}>
            <button type="button" className={css.tool} aria-label={t('review.openFileAria', { name: file.display })} data-review-tool="open-file"
              onClick={() => { tab.actions.openResource(fileAddressFor(sessionId, cwd, resolveWorkspacePath(turnCwd, file.path))) }}>
              <IconInspectOutlineRegular />
            </button>
          </Tooltip>}
          {file !== undefined && renderSlot('deliverables.review.file.actions', {
            actionUrl: changedFileUrl(sessionId, seq, index), available: native,
            pending: phase === 'opening' || phase === 'revealing',
            onAction: (action, application) => openChanged(sessionId, seq, index, action, application),
          })}
        </span>
      </div>
      {summaryState === 'loading' && <p className={diffCss.status} role="status">{t('diff.loading')}</p>}
      {summaryState === 'missing' && <p className={diffCss.status}>{t('diff.missing')}</p>}
      {file !== undefined && <FileDiff key={index} viewRef={rememberView} state={diffState} split={split} wrap={wrap} t={t}
        retry={retryDiff} />}
    </div>
  )
}
