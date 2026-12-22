/** Decorative vector assets use the active theme, including system appearance changes. */
import type { GlobalStandardProps, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SidebarBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { HeroBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { useState } from 'react'
import mark from './assets/mark-v2.svg'
import sunset from './assets/sunset-birds.svg'
import css from './Brand.module.css'

type Appearance = Pick<GlobalStandardProps, 'useTheme'>

function Artwork({ useTheme, size, landscape = false }: Appearance & { size: number; landscape?: boolean }) {
  const dark = useTheme(snapshot => snapshot.active.colorScheme === 'dark')
  const asset = landscape ? sunset : mark
  const [retried, setRetried] = useState(false)
  return <img key={Number(retried)} className={landscape ? css.landscape : css.art} alt="" draggable={false}
    data-inkstone-welcome={landscape ? '' : undefined} src={dark ? `${asset}#night` : asset}
    width={landscape ? 320 : size} height={landscape ? 112 : size}
    onError={retried ? undefined : () => { setRetried(true) }} />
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
