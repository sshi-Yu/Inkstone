/** Decorative vector assets use the active theme, including system appearance changes. */
import { useRef, useState, type MouseEvent } from 'react'
import type { GlobalStandardProps, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SidebarBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { HeroBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import mark from './assets/mark-v2.svg'
import sunset from './assets/sunset-birds.svg'
import css from './Brand.module.css'

type Appearance = Pick<GlobalStandardProps, 'useTheme'>
interface Ripple {
  readonly id: number
  readonly x: number
  readonly y: number
}

function Artwork({ useTheme, size, landscape = false }: Appearance & { size: number; landscape?: boolean }) {
  const dark = useTheme(snapshot => snapshot.active.colorScheme === 'dark')
  const asset = landscape ? sunset : mark
  const [retried, setRetried] = useState(false)
  const [ripples, setRipples] = useState<readonly Ripple[]>([])
  const rippleId = useRef(0)
  const img = (
    <img key={Number(retried)} className={landscape ? css.landscape : css.art} alt="" draggable={false}
      data-inkstone-welcome={landscape ? '' : undefined} src={dark ? `${asset}#night` : asset}
      width={landscape ? 320 : size} height={landscape ? 112 : size}
      onError={retried ? undefined : () => { setRetried(true) }} />
  )
  if (!landscape) return img
  const onClick = (event: MouseEvent<HTMLSpanElement>): void => {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const id = ++rippleId.current
    const next: Ripple = { id, x: event.clientX - rect.left, y: event.clientY - rect.top }
    setRipples(current => [...current.slice(-3), next])
  }
  return (
    <span className={css.landscapeStage} onClick={onClick}>
      <span className={css.landscapeAura} aria-hidden="true" />
      {img}
      {ripples.map(ripple => (
        <span
          key={ripple.id}
          className={css.ripple}
          style={{ left: ripple.x, top: ripple.y }}
          aria-hidden="true"
          onAnimationEnd={() => { setRipples(current => current.filter(item => item.id !== ripple.id)) }}
        />
      ))}
    </span>
  )
}

/**
 * @param props - Sidebar mark size and theme selector.
 * @returns The compact mark for the sidebar and rail.
 */
export function InkstoneMark({ size, useTheme }: SidebarBrandMarkOwnerProps & Appearance) {
  return <Artwork size={size} useTheme={useTheme} />
}

/**
 * @param props - Shared translations for builds without a configured title.
 * @returns The same product name as the document title.
 */
export function InkstoneName({ t }: PropsLocale<'common'>) {
  return <span className={css.name}>{process.env.DSH_CLIENT_TITLE ?? t('brand.localBuild')}</span>
}

/**
 * @param props - Hero presentation and theme selector.
 * @returns A landscape on the standalone home and a compact mark in embedded views.
 */
export function WelcomeArtwork({ size, standalone, useTheme }: HeroBrandMarkOwnerProps & Appearance) {
  return <Artwork size={size} useTheme={useTheme} landscape={standalone} />
}
