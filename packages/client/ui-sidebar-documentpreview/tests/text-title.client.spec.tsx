// @vitest-environment jsdom
/** The chip title: the file type's sheet, then the name the registry captured. */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { TextTitle, splitMiddleFilename } from '../src/client/TextTitle.tsx'

afterEach(cleanup)

function props(title: string): PropsRuntime<'sidebar.right.pane.tab.title'> {
  return { useTabInfo: () => ({ tab: { title } }) } as unknown as PropsRuntime<'sidebar.right.pane.tab.title'>
}

describe('TextTitle', () => {
  it('draws the type sheet before the title text, sized to the chip line', () => {
    const { container } = render(<TextTitle {...props('README.md')} />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('width')).toBe('16')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(container.textContent).toBe('README.md')
  })

  it('picks the sheet from the title\'s extension', () => {
    const markdown = render(<TextTitle {...props('notes.md')} />).container.querySelector('svg')?.innerHTML
    const pdf = render(<TextTitle {...props('paper.pdf')} />).container.querySelector('svg')?.innerHTML
    expect(markdown).not.toBe(pdf)
  })

  it('splits long filenames so middle truncation keeps the ending and extension visible', () => {
    expect(splitMiddleFilename('BRAND_GUIDELINES.md')).toEqual(['BRAND_GUIDELIN', 'ES.md'])
    expect(splitMiddleFilename('THIRD_PARTY_NOTICES.md')).toEqual(['THIRD_PARTY_NOTIC', 'ES.md'])
    expect(splitMiddleFilename('LONG_FILENAME_WITHOUT_EXT')).toEqual(['LONG_FILENAME_WITHOUT_', 'EXT'])
    expect(splitMiddleFilename('.gitignore')).toEqual(['.gitign', 'ore'])
    expect(splitMiddleFilename('中文长文档标题示例说明.md')).toEqual(['中文长文档标题示例', '说明.md'])
    expect(splitMiddleFilename('a.md')).toBeUndefined()
    expect(splitMiddleFilename('Makefile')).toBeUndefined()
    expect(splitMiddleFilename('file.superlongextension')).toEqual(['file.superlongextens', 'ion'])
  })

  it('exposes the full title tooltip for truncated chips', () => {
    const { container } = render(<TextTitle {...props('THIRD_PARTY_NOTICES.md')} />)
    expect(container.querySelector('[title]')?.getAttribute('title')).toBe('THIRD_PARTY_NOTICES.md')
    expect(container.textContent).toBe('THIRD_PARTY_NOTICES.md')
  })
})
