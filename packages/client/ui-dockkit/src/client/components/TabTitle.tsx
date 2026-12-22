/** Title content shared by strip chips and floating-panel headers. */
import type { ReactNode } from 'react'
import css from './dockkit.module.css'

/** @param props - title content. @returns the title shared by docked and floating tabs. */
export function TabTitle({ children }: { readonly children: ReactNode }): ReactNode {
  return <span className={css.tabTitle} data-dockkit-tab-title>{children}</span>
}
