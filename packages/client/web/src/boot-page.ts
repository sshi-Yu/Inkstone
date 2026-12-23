/** Framework-free startup and failure reporting, available before the locale and renderer plugins. */
import type { LoaderEntryState } from './loader-status.ts'
import css from './boot-page.module.css'

interface BootCopy {
  inkstone?: string
  loading: string
  activated: string
  failed: string
}

const labels = {
  en: { loading: 'Loading plugins…', activated: 'Activated plugins', failed: 'Failed to load plugins' },
  zh: { inkstone: '砚台', loading: '正在加载插件…', activated: '已激活插件', failed: '插件加载失败' },
  ja: { loading: 'プラグインを読み込み中…', activated: '有効なプラグイン', failed: 'プラグインの読み込みに失敗しました' },
  es: { loading: 'Cargando complementos…', activated: 'Complementos activados', failed: 'No se pudieron cargar los complementos' },
  fr: { loading: 'Chargement des extensions…', activated: 'Extensions activées', failed: 'Échec du chargement des extensions' },
  de: { loading: 'Plugins werden geladen…', activated: 'Aktivierte Plugins', failed: 'Plugins konnten nicht geladen werden' },
  ru: { loading: 'Загрузка плагинов…', activated: 'Активированные плагины', failed: 'Не удалось загрузить плагины' },
  pt: { loading: 'Carregando plugins…', activated: 'Plugins ativados', failed: 'Falha ao carregar plugins' },
} satisfies Record<string, BootCopy>

function bootLanguage(locale: string): keyof typeof labels {
  const [language] = locale.toLowerCase().split('-')
  return language === 'zh' || language === 'ja' || language === 'es' || language === 'fr'
    || language === 'de' || language === 'ru' || language === 'pt' ? language : 'en'
}

function startupLanguage(): keyof typeof labels {
  try {
    const saved = localStorage.getItem(`dsh.boot.language:${location.pathname}`)
    if (saved !== null && Object.hasOwn(labels, saved)) return bootLanguage(saved)
  } catch (error) {
    if (!(error instanceof DOMException)) throw error
  }
  return bootLanguage(navigator.language)
}

function div(className: string | undefined, text?: string): HTMLDivElement {
  const element = document.createElement('div')
  element.className = className ?? ''
  if (text !== undefined) element.textContent = text
  return element
}

const CROSSING_MS = 960
const MAX_FRAME_MS = 32
const HANDOFF_LIMIT_MS = 1500

/** Kernel-owned page mounted below the application's root element. */
export class BootPage {
  private readonly root = div(css.boot)
  private readonly card = div(css.card)
  private readonly stage = document.createElement('div')
  private readonly wordmark = document.createElement('div')
  private readonly status = document.createElement('span')
  private readonly counter = document.createElement('span')
  private readonly details = document.createElement('details')
  private readonly summary = document.createElement('summary')
  private readonly list = document.createElement('ol')
  private readonly active = new Set<string>()
  private readonly failed = new Set<string>()
  private readonly copy: BootCopy
  private readonly motion = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined
  private frame: number | undefined
  private previousTime: number | undefined
  private progress = 0
  private handoff: (() => void) | undefined
  private finished = false
  private total = 0
  private failure: string | undefined

  /**
   * Build and attach the boot page.
   * @param container - Application mount point.
   */
  constructor(container: HTMLElement) {
    const language = startupLanguage()
    this.card.lang = language
    this.copy = labels[language]
    this.root.dataset.dshBoot = ''
    this.card.dataset.dshStartup = ''
    this.stage.dataset.startupScene = ''
    this.wordmark.dataset.startupTitle = ''
    const title = document.title.trim() || 'HARNESS'
    this.wordmark.textContent = title === 'Inkstone' ? this.copy.inkstone ?? title : title
    if (title === 'Inkstone') document.title = this.wordmark.textContent
    this.status.dataset.startupStatus = ''
    this.stage.setAttribute('role', 'progressbar')
    this.stage.setAttribute('aria-label', this.copy.loading)
    this.stage.addEventListener('click', this.ripple)
    const hint = document.createElement('span')
    hint.textContent = this.copy.loading
    this.counter.className = css.counter ?? ''
    this.status.append(hint, this.counter)
    this.list.setAttribute('aria-label', this.copy.activated)
    this.list.tabIndex = 0
    this.details.append(this.summary, this.list)
    this.details.addEventListener('toggle', this.showEntries)
    this.card.append(this.stage, this.wordmark, this.status)
    this.root.append(this.card)
    container.append(this.root)
    document.addEventListener('visibilitychange', this.refresh)
    this.motion?.addEventListener('change', this.refresh)
  }

  /**
   * Set the number of entries represented by the crossing.
   * @param total - Complete boot roster size.
   */
  setTotal(total: number): void {
    this.total = total
    this.paint(this.progress)
    this.refresh()
  }

  /**
   * Count the first activation of each entry, including entries reloaded during startup.
   * @param id - Loader entry name.
   * @param state - Projected fiber state.
   */
  setState(id: string, state: LoaderEntryState): void {
    if (this.finished) return
    if (state === 'active' && !this.active.has(id)) {
      this.active.add(id)
      if (this.active.size === 1) {
        this.status.replaceWith(this.details)
        this.summary.append(this.status)
      }
      this.refresh()
      if (this.details.open) this.appendEntry(id)
    }
    if (state === 'failed') {
      this.failed.add(id)
      this.renderReport()
    } else if (this.failed.delete(id)) {
      this.renderReport()
    }
  }

  /**
   * Display the boot failure report.
   * @param message - Failure report text.
   */
  fail(message: string): void {
    this.failure = message
    this.stopProgress()
    this.renderReport()
  }

  /**
   * Let the ferry arrive after a successful activation audit, including optional failures.
   * @returns Resolves when the page can be handed to the renderer or has been disposed.
   */
  finish(): Promise<void> {
    if (this.finished || this.total === 0) {
      this.stopProgress()
      return Promise.resolve()
    }
    return new Promise<void>((resolve) => {
      const limit = window.setTimeout(() => { this.arrive() }, HANDOFF_LIMIT_MS)
      this.handoff = () => {
        window.clearTimeout(limit)
        resolve()
      }
      this.refresh()
    })
  }

  /** Detach the page before or after the UI renderer takes the mount point. */
  dispose(): void {
    this.stopProgress()
    this.details.removeEventListener('toggle', this.showEntries)
    this.stage.removeEventListener('click', this.ripple)
    this.root.remove()
  }

  private readonly ripple = (event: MouseEvent): void => {
    if (this.motion?.matches) return
    const rect = this.stage.getBoundingClientRect()
    const ripple = div(css.ripple)
    ripple.style.left = `${String(event.clientX - rect.left)}px`
    ripple.style.top = `${String(event.clientY - rect.top)}px`
    ripple.addEventListener('animationend', () => { ripple.remove() }, { once: true })
    ripple.addEventListener('animationcancel', () => { ripple.remove() }, { once: true })
    this.stage.append(ripple)
  }

  private readonly showEntries = (): void => {
    this.list.replaceChildren()
    if (!this.details.open) return
    for (const name of this.active) this.appendEntry(name)
  }

  private appendEntry(name: string): void {
    const item = document.createElement('li')
    item.textContent = name
    this.list.append(item)
  }

  private renderReport(): void {
    if (this.failure === undefined && this.failed.size === 0) {
      delete this.root.dataset.dshBootFailed
      this.card.replaceChildren(this.stage, this.wordmark, this.active.size > 0 ? this.details : this.status)
      return
    }
    this.root.dataset.dshBootFailed = ''
    const report = div(css.failed)
    report.setAttribute('role', 'alert')
    report.append(div(css.failedTitle, this.copy.failed))
    for (const name of this.failed) report.append(div(css.failedItem, name))
    if (this.failure !== undefined) report.append(div(css.failedItem, this.failure))
    this.card.replaceChildren(this.wordmark, report)
  }

  private get target(): number {
    return this.handoff === undefined ? Math.min(1, this.active.size / this.total) : 1
  }

  private readonly refresh = (): void => {
    if (this.finished || this.total === 0) return
    if (this.motion === undefined || this.motion.matches || document.hidden || this.progress >= 1) {
      this.cancelFrame()
      if (this.handoff !== undefined) this.arrive()
      else this.paint(this.target)
    } else if (this.frame === undefined && this.progress < this.target) {
      this.frame = window.requestAnimationFrame(this.advance)
    }
  }

  private readonly advance = (time: number): void => {
    this.frame = undefined
    const elapsed = Math.min(MAX_FRAME_MS, time - (this.previousTime ?? time))
    this.previousTime = time
    const speed = Math.min(1, 0.32 + (1 - this.progress) * 4)
    this.paint(Math.min(this.target, this.progress + elapsed * speed / CROSSING_MS))
    if (this.progress < this.target) this.frame = window.requestAnimationFrame(this.advance)
    else {
      this.previousTime = undefined
      if (this.handoff !== undefined) this.frame = window.requestAnimationFrame(() => { this.arrive() })
    }
  }

  private paint(progress: number): void {
    if (this.total === 0) return
    this.progress = progress
    const count = Math.min(this.active.size, Math.round(progress * this.total))
    this.stage.style.setProperty('--dsh-boot-progress', String(progress))
    const text = `${String(count)} / ${String(this.total)}`
    if (this.counter.textContent === text) return
    this.stage.setAttribute('aria-valuemax', String(this.total))
    this.stage.setAttribute('aria-valuenow', String(count))
    this.counter.textContent = text
  }

  private arrive(): void {
    this.paint(1)
    this.stopProgress()
  }

  private cancelFrame(): void {
    if (this.frame !== undefined) window.cancelAnimationFrame(this.frame)
    this.frame = undefined
    this.previousTime = undefined
  }

  /** Cancel any pending crossing when the carrier takes ownership or startup ends. */
  stopProgress(): void {
    this.finished = true
    this.cancelFrame()
    document.removeEventListener('visibilitychange', this.refresh)
    this.motion?.removeEventListener('change', this.refresh)
    this.handoff?.()
    this.handoff = undefined
  }
}
