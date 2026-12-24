import { constants, zstdCompressSync } from 'node:zlib'
import { link, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { importInkstoneHistory } from '../scripts/import-inkstone-history.ts'

describe('Ink history import', () => {
  let root: string
  let source: string
  let target: string
  let session: string
  const folder = join('sessions', '_no-cwd', 'example')
  const current = 'session.v4.jsonl.zstd'

  function generation(version: number) {
    const header = { type: 'session', version, id: 'example', createdAt: 1, isSeeded: false, delegationDepth: 0 }
    const message = { id: 'sample', role: 'user', content: [{ type: 'text', text: '你好，墨' }], source: { kind: 'user' } }
    const events = [
      { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } },
      { type: 'step/start', seq: 1, time: 2, data: { turn: 1, step: 1 } },
      { type: 'user/message', seq: 2, time: 3, data: message, surfaceOp: 'append' },
      { type: 'step/end', seq: 3, time: 4, data: { turn: 1, step: 1 } },
      { type: 'turn/end', seq: 4, time: 5, data: { turn: 1, reason: { kind: 'completed' } } },
    ]
    const options = { params: { [constants.ZSTD_c_checksumFlag]: 1 } }
    return Buffer.concat([
      zstdCompressSync(`${JSON.stringify(header)}\n`, options),
      zstdCompressSync(events.map(event => `${JSON.stringify(event)}\n`).join(''), options),
    ])
  }

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'inkstone-history-'))
    source = join(root, 'backup')
    target = join(root, 'preview')
    session = join(source, folder)
    await mkdir(session, { recursive: true })
    await writeFile(join(session, current), generation(4))
  })
  afterEach(async () => { await rm(root, { recursive: true, force: true }) })

  it('reads without writing and copies only committed generations, preserving their bytes', async () => {
    const previous = 'session.v3.jsonl.zstd'
    await writeFile(join(session, previous), generation(3))
    await writeFile(join(source, '.credentials.yaml'), 'fixture')
    await writeFile(join(session, 'session.lock'), 'fixture')
    await writeFile(join(session, 'extra.txt'), 'fixture')
    const counts = { sessions: 1, generations: 2 }
    expect(await importInkstoneHistory(source, target, false)).toEqual(counts)
    expect(await readdir(root)).toEqual(['backup'])
    expect(await importInkstoneHistory(source, target, true)).toEqual(counts)
    expect(await readdir(target)).toEqual(['sessions'])
    expect((await readdir(join(target, folder))).sort()).toEqual([previous, current])
    for (const name of [previous, current]) {
      expect(await readFile(join(target, folder, name))).toEqual(await readFile(join(session, name)))
    }
    await expect(importInkstoneHistory(source, target, true)).rejects.toThrow('already exist')
    expect(await readFile(join(target, folder, current))).toEqual(generation(4))
  })

  it('leaves deletion residue in the backup untouched even when validation rejects it', async () => {
    const residue = join(source, 'sessions', '_no-cwd', 'old~deleting-0123456789ab')
    await mkdir(residue)
    const bytes = generation(4)
    await writeFile(join(residue, current), bytes)
    for (const apply of [false, true]) {
      await expect(importInkstoneHistory(source, target, apply)).rejects.toThrow('unreadable')
      expect(await readFile(join(residue, current))).toEqual(bytes)
    }
    expect(await readdir(target)).toEqual([])
  })

  it('refuses nested profiles, active desktop operations and redirected directories', async () => {
    await expect(importInkstoneHistory(source, join(source, 'nested'), true)).rejects.toThrow('non-nested')
    const profile = join(target, 'profiles', 'desktop')
    await mkdir(profile, { recursive: true })
    await writeFile(join(profile, 'lock'), String(process.pid))
    await expect(importInkstoneHistory(source, target, true)).rejects.toThrow('busy')
    const redirected = join(root, 'redirected')
    await symlink(source, redirected, 'junction')
    await expect(importInkstoneHistory(source, redirected, true)).rejects.toThrow('without links')
    await symlink(source, join(session, 'redirected'), 'junction')
    await expect(importInkstoneHistory(source, join(root, 'new'), true)).rejects.toThrow('Links')
  })

  it('reads historical messages without publishing an upgraded generation in either home', async () => {
    const previous = 'session.v3.jsonl.zstd'
    const bytes = generation(3)
    await rm(join(session, current))
    await writeFile(join(session, previous), bytes)
    expect(await importInkstoneHistory(source, target, true)).toEqual({ sessions: 1, generations: 1 })
    for (const directory of [session, join(target, folder)]) {
      expect(await readdir(directory)).toEqual([previous])
      expect(await readFile(join(directory, previous))).toEqual(bytes)
    }
  })

  it('refuses hard-linked logs and incompatible storage encodings', async () => {
    await link(join(session, current), join(root, 'alias'))
    await expect(importInkstoneHistory(source, target, true)).rejects.toThrow('unlinked')
    await rm(join(root, 'alias'))
    await writeFile(join(session, 'session.jsonl'), '{}')
    await expect(importInkstoneHistory(source, target, true)).rejects.toThrow('Zstandard')
    expect(await readdir(root)).toEqual(['backup'])
  })

  it('removes the staged copy on reader failure without changing the source', async () => {
    const broken = join(source, 'sessions', '_no-cwd', 'broken')
    await mkdir(broken)
    await writeFile(join(broken, current), 'not a Zstandard log')
    await expect(importInkstoneHistory(source, target, true)).rejects.toThrow('unreadable')
    expect(await readdir(target)).toEqual([])
    expect(await readFile(join(broken, current), 'utf8')).toBe('not a Zstandard log')
  })
})
