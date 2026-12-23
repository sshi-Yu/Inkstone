/** Project file names restored from browser storage. */
import { describe, expect, it } from 'vitest'
import { readProjectFiles } from '../src/client/project-files.ts'

describe('saved project files', () => {
  it('keeps the first occurrence of each valid relative file in its own project', () => {
    const pins = readProjectFiles({
      first: ['images/red.png', null, 'src/笔记.txt', 'images/red.png', 1, { path: 'ignored' }],
      second: ['src/笔记.txt'],
      empty: [],
      invalid: 'file.txt',
    })
    expect([...pins.keys()]).toEqual(['first', 'second'])
    expect([...pins.get('first')!]).toEqual(['images/red.png', 'src/笔记.txt'])
    expect([...pins.get('second')!]).toEqual(['src/笔记.txt'])
  })

  it('skips malformed lists and paths that cannot represent a file under the working directory', () => {
    for (const stored of [null, false, 'file.txt', [['file.txt']]]) expect(readProjectFiles(stored).size).toBe(0)
    const paths = [
      '', '.', '..', './file', '../other', 'dir/../other', 'dir//file', 'dir/', '/outside', 'C:/outside', 'C:other',
      '\\\\server\\share', 'dir\\..\\other', 'bad\0name', '\ud800',
    ]
    expect(readProjectFiles({ project: paths }).size).toBe(0)
  })
})
