/** Decorative vector assets use the active theme, including system appearance changes. */
import type { GlobalStandardProps, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SidebarBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { HeroBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import mark from './assets/mark-v2.svg'
import sunset from './assets/sunset-birds.svg'
import css from './Brand.module.css'

type Appearance = Pick<GlobalStandardProps, 'useTheme'>

function useArtwork(useTheme: Appearance['useTheme'], asset: string): string {
  const dark = useTheme(snapshot => snapshot.active.colorScheme === 'dark')
  return dark ? `${asset}#night` : asset
}

/**
 * @param props - Sidebar mark size and theme selector.
 * @returns The compact mark for the sidebar and rail.
 */
export function InkstoneMark({ size, useTheme }: SidebarBrandMarkOwnerProps & Appearance) {
  return <img className={css.art} alt="" draggable={false} src={useArtwork(useTheme, mark)} width={size} height={size} />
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
  const src = useArtwork(useTheme, standalone ? sunset : mark)
  if (!standalone) return <img className={css.art} alt="" draggable={false} src={src} width={size} height={size} />
  return <img className={css.landscape} data-inkstone-welcome="" alt="" draggable={false} src={src} width={320} height={112} />
}
