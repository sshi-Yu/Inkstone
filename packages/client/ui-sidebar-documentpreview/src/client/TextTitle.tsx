/**
 * The text type's chip title: the file type's coloured sheet before the name
 * the registry captured at open time. Registered under
 * `sidebar.right.pane.tab.title`; without it the chip would show the bare name.
 */
import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { FileTypeIcon, classifyFileType } from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './TextPreview.module.css'

/**
 * Split a filename so CSS can truncate the middle while keeping the ending and extension visible.
 * @param title - full tab title text.
 * @returns head and tail segments, or undefined when standard end truncation is clearer.
 */
export function splitMiddleFilename(title: string): readonly [head: string, tail: string] | undefined {
  const dot = title.lastIndexOf('.')
  // Keep short extensions plus up to 2 trailing stem characters so names render as `xxx…xx.md`.
  if (dot > 0 && dot < title.length - 1) {
    const ext = title.slice(dot)
    if (ext.length <= 10) {
      const stem = title.slice(0, dot)
      if (stem.length <= 4) return undefined
      const keep = Math.min(2, stem.length - 2)
      return [stem.slice(0, stem.length - keep), `${stem.slice(stem.length - keep)}${ext}`]
    }
  }
  if (title.length <= 8) return undefined
  return [title.slice(0, -3), title.slice(-3)]
}

/**
 * The title as the chip and a floating panel's header show it.
 * @param props - the tab information hook.
 * @returns the type's 16px sheet followed by the tab's title text.
 */
export function TextTitle({ useTabInfo }: PropsRuntime<'sidebar.right.pane.tab.title'>): ReactNode {
  const { tab } = useTabInfo()
  const parts = splitMiddleFilename(tab.title)
  return (
    <>
      <FileTypeIcon kind={classifyFileType(tab.title)} size={16} className={css.titleIcon} />
      <span className={clsx(css.titleText, parts === undefined && css.titlePlain)} title={tab.title}>
        {parts === undefined
          ? tab.title
          : (
            <>
              <span className={css.titleHead}>{parts[0]}</span>
              <span className={css.titleTail}>{parts[1]}</span>
            </>
          )}
      </span>
    </>
  )
}
