/**
 * Framework-free boot page and failure report. It remains available when a
 * client plugin fails because React arrives only with the UI renderer.
 * @module @deepseek-ai/dsh-client-web/src/boot-page
 */
import type { LoaderEntryState } from './loader-status.ts'
import css from './boot-page.module.css'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Create a div with one module class and optional text. */
function div(className: string | undefined, text?: string): HTMLDivElement {
  const el = document.createElement('div')
  el.className = className ?? ''
  if (text !== undefined) el.textContent = text
  return el
}

function svgElement<Tag extends keyof SVGElementTagNameMap>(tag: Tag, className: string | undefined): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS(SVG_NS, tag)
  if (className !== undefined) element.setAttribute('class', className)
  return element
}

/** Build the inline Inkstone mountain-and-sun emblem so frame 0 needs no extra request. */
function createEmblem(): SVGSVGElement {
  const svg = svgElement('svg', css.emblem)
  svg.setAttribute('viewBox', '0 0 96 96')
  svg.setAttribute('aria-hidden', 'true')

  const sunGroup = svgElement('g', css.sunLayer)
  const sun = svgElement('circle', css.sun)
  sun.setAttribute('cx', '69')
  sun.setAttribute('cy', '24')
  sun.setAttribute('r', '10.5')
  sunGroup.append(sun)

  const ridgeBack = svgElement('path', css.ridgeBack)
  ridgeBack.setAttribute('d', 'M10.5 49.5C15.2 37.2 32.5 22.5 46.8 22.5C53.6 22.5 56.8 26.8 55.2 32.8C53 41 39.2 47.6 27 50.8C17.8 53.2 8.2 54.8 10.5 49.5Z')

  const ridgeFront = svgElement('path', css.ridgeFront)
  ridgeFront.setAttribute('d', 'M6.5 70C6.5 61.5 17 58.2 29 55C49.6 49.5 62.2 36.2 75.2 36.2C84.2 36.2 90 43.2 90 52.8C90 70.4 69.8 85 38.2 85C19.2 85 6.5 78.8 6.5 70Z')

  svg.append(sunGroup, ridgeBack, ridgeFront)
  return svg
}

/** Kernel-owned page mounted below the application's root element. */
export class BootPage {
  private readonly root: HTMLDivElement
  private readonly card: HTMLDivElement
  private readonly stage: HTMLDivElement
  private readonly wordmark: HTMLDivElement
  private readonly progress: HTMLDivElement
  private readonly progressFill: HTMLDivElement
  private readonly spinner: HTMLDivElement
  private readonly statusRow: HTMLDivElement
  private readonly hint: HTMLDivElement
  private readonly counter: HTMLDivElement
  private readonly states = new Map<string, LoaderEntryState>()
  private readonly active = new Set<string>()
  private readonly reducedMotion = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined
  private readonly onPointerMove: (event: PointerEvent) => void
  private readonly onPointerLeave: () => void
  private readonly onStageClick: (event: MouseEvent) => void
  private total = 0
  private failure: string | undefined

  /**
   * Build and attach the boot page.
   * @param container - Application mount point.
   */
  constructor(container: HTMLElement) {
    this.root = div(css.boot)
    this.root.dataset.dshBoot = ''
    this.card = div(css.card)

    this.stage = div(css.stage)
    const aura = div(css.aura)
    this.spinner = div(css.spinner)
    this.spinner.dataset.dshBootSpinner = ''
    this.stage.append(aura, this.spinner, createEmblem())

    const title = document.title.trim()
    this.wordmark = div(css.wordmark, title.length > 0 ? title : 'HARNESS')

    this.progress = div(css.progress)
    this.progressFill = div(css.progressFill)
    this.progress.append(this.progressFill)

    this.statusRow = div(css.statusRow)
    this.hint = div(css.hint, 'Loading plugins…')
    this.counter = div(css.counter)
    this.statusRow.append(this.hint, this.counter)

    this.card.append(this.stage, this.wordmark, this.progress, this.statusRow)
    this.root.append(this.card)
    container.append(this.root)

    this.onPointerMove = (event: PointerEvent): void => {
      if (this.reducedMotion?.matches || event.pointerType === 'touch') return
      const nx = (event.clientX / window.innerWidth) * 2 - 1
      const ny = (event.clientY / window.innerHeight) * 2 - 1
      this.stage.style.setProperty('--dsh-boot-px', `${(nx * 3).toFixed(2)}px`)
      this.stage.style.setProperty('--dsh-boot-py', `${(ny * 3).toFixed(2)}px`)
    }
    this.onPointerLeave = (): void => {
      this.stage.style.setProperty('--dsh-boot-px', '0px')
      this.stage.style.setProperty('--dsh-boot-py', '0px')
    }
    this.onStageClick = (event: MouseEvent): void => {
      if (this.reducedMotion?.matches) return
      const rect = this.stage.getBoundingClientRect()
      const ripple = div(css.ripple)
      ripple.setAttribute('aria-hidden', 'true')
      ripple.style.left = `${String(event.clientX - rect.left)}px`
      ripple.style.top = `${String(event.clientY - rect.top)}px`
      const remove = (): void => { ripple.remove() }
      ripple.addEventListener('animationend', remove, { once: true })
      ripple.addEventListener('animationcancel', remove, { once: true })
      this.stage.append(ripple)
    }

    this.root.addEventListener('pointermove', this.onPointerMove, { passive: true })
    this.root.addEventListener('pointerleave', this.onPointerLeave)
    this.stage.addEventListener('click', this.onStageClick)
    this.updateProgress()
  }

  /**
   * Set the number of loader entries represented by the progress arc.
   * @param total - Complete boot roster size.
   */
  setTotal(total: number): void {
    this.total = total
    this.updateProgress()
  }

  /**
   * Project one loader entry's fiber state.
   * @param id - Loader entry name.
   * @param state - Projected fiber state.
   */
  setState(id: string, state: LoaderEntryState): void {
    this.states.set(id, state)
    if (state === 'active') this.active.add(id)
    this.updateProgress()
    this.render()
  }

  /**
   * Display the boot failure report.
   * @param message - Failure report text.
   */
  fail(message: string): void {
    this.failure = message
    this.render()
  }

  /** Detach the page before or after the UI renderer takes the mount point. */
  dispose(): void {
    this.root.removeEventListener('pointermove', this.onPointerMove)
    this.root.removeEventListener('pointerleave', this.onPointerLeave)
    this.stage.removeEventListener('click', this.onStageClick)
    this.root.remove()
  }

  /** Redraw the state-dependent content below the wordmark. */
  private render(): void {
    const failed = [...this.states].filter(([, state]) => state === 'failed').map(([id]) => id)
    if (this.failure === undefined && failed.length === 0) {
      delete this.root.dataset.dshBootFailed
      if (this.statusRow.parentElement !== this.card) {
        this.card.replaceChildren(this.stage, this.wordmark, this.progress, this.statusRow)
      }
      return
    }
    this.root.dataset.dshBootFailed = ''
    const report = div(css.failed)
    report.setAttribute('role', 'alert')
    report.append(div(css.failedTitle, 'Failed to load plugins'))
    for (const id of failed) report.append(div(css.failedItem, id))
    if (this.failure !== undefined) report.append(div(css.failedItem, this.failure))
    this.card.replaceChildren(this.stage, this.wordmark, report)
  }

  /** Keep activation progress inside the markup preserved by the renderer during hydration. */
  private updateProgress(): void {
    const ratio = this.total === 0 ? 0 : Math.min(this.active.size / this.total, 1)
    const arc = `${String(Math.round(72 + ratio * 216))}deg`
    this.spinner.style.setProperty('--dsh-boot-arc', arc)
    this.card.style.setProperty('--dsh-boot-progress', ratio.toFixed(4))
    this.counter.textContent = this.total > 0 ? `${String(Math.min(this.active.size, this.total))} / ${String(this.total)}` : ''
  }
}
