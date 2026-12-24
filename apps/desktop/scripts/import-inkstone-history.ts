/** Offline, copy-only import of the default compressed Session store into a fresh preview profile. */
import { Context } from '@deepseek-ai/cordis'
import { parseSessionFormatLogFilename } from '@deepseek-ai/dsh-session-format'
import * as JsonlSessionPersistence from '@deepseek-ai/dsh-session-persistence-jsonl'
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { inkstonePreviewState } from '../src/inkstone/preview.ts'
import { resolveDesktopPaths } from '../src/paths.ts'

async function inspectPath(path: string) {
  try {
    return await lstat(path, { bigint: true })
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}

async function checkDirectories(path: string) {
  const parent = dirname(path)
  if (parent !== path) await checkDirectories(parent)
  const entry = await inspectPath(path)
  if (entry && !entry.isDirectory()) throw new Error(`Expected a directory without links: ${path}`)
}

function contains(parent: string, child: string) {
  const suffix = relative(parent, child)
  return !isAbsolute(suffix) && suffix !== '..' && !suffix.startsWith(`..${sep}`)
}

async function checkHomes(source: string, target: string) {
  for (const home of [source, target]) {
    const paths = resolveDesktopPaths(home)
    await checkDirectories(paths.profile)
    if (await inspectPath(paths.lock)) throw new Error(`Desktop profile is busy: ${home}`)
  }
  if (await inspectPath(join(target, 'sessions'))) throw new Error('Preview sessions already exist. Import requires a fresh store.')
}

async function inventory(root: string) {
  const files = new Map<string, readonly bigint[]>()
  const sessions = new Set<string>()
  async function visit(directory: string, depth: number) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isSymbolicLink()) throw new Error(`Links are not supported: ${path}`)
      if (depth < 2 && entry.isDirectory()) {
        await visit(path, depth + 1)
        continue
      }
      if (!entry.name.includes('.jsonl')) continue
      if (depth !== 2 || !entry.name.endsWith('.zstd')
        || parseSessionFormatLogFilename(entry.name.slice(0, -'.zstd'.length)) === undefined) {
        throw new Error(`Expected a completed default Zstandard session log: ${path}`)
      }
      const info = await lstat(path, { bigint: true })
      if (!info.isFile() || info.nlink !== 1n) throw new Error(`Expected a regular, unlinked session log: ${path}`)
      files.set(relative(root, path), [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs])
      sessions.add(directory)
    }
  }
  await checkDirectories(root)
  await visit(root, 0)
  if (!files.size) throw new Error('No default session logs found in the backup.')
  return { files, sessions: sessions.size }
}

async function verifySessions(root: string, expected: number) {
  const ctx = new Context()
  try {
    await ctx.plugin(JsonlSessionPersistence, { root })
    const snapshots = await ctx.sessionPersistence.list()
    if (new Set(snapshots.map(snapshot => snapshot.header.id)).size !== expected) {
      throw new Error('The backup contains unreadable, unsupported or duplicate sessions.')
    }
    for (const { header } of snapshots) {
      const handle = await ctx.sessionPersistence.open(header.id, 'read')
      try {
        await handle.read()
      } finally {
        await handle.close()
      }
    }
  } finally {
    await ctx.fiber.dispose()
  }
}

/**
 * Check a trusted, offline backup and optionally publish a complete copy without rewriting generations.
 * @param sourceHome - Backup of the original Harness home.
 * @param previewHome - Independent preview home, with no sessions directory.
 * @param apply - Publish the verified copy when true; otherwise verify a disposable copy.
 * @returns Counts of sessions and physical generations checked.
 */
export async function importInkstoneHistory(sourceHome: string, previewHome: string, apply: boolean) {
  const source = resolve(sourceHome)
  const target = resolve(previewHome)
  if (contains(source, target) || contains(target, source)) throw new Error('Use separate, non-nested homes.')
  await checkHomes(source, target)
  const root = join(source, 'sessions')
  const initial = await inventory(root)
  const counts = { sessions: initial.sessions, generations: initial.files.size }
  let staging: string | undefined
  try {
    const parent = apply ? target : tmpdir()
    if (contains(source, parent)) throw new Error('Choose a temporary directory outside the backup.')
    if (apply) await mkdir(target, { recursive: true, mode: 0o700 })
    staging = await mkdtemp(join(parent, '.import-'))
    for (const file of initial.files.keys()) {
      const destination = join(staging, file)
      await mkdir(dirname(destination), { recursive: true, mode: 0o700 })
      await copyFile(join(root, file), destination, constants.COPYFILE_EXCL)
    }
    await verifySessions(staging, initial.sessions)
    if (!isDeepStrictEqual(initial, await inventory(root))) throw new Error('Backup changed during import. Use an offline copy.')
    await checkHomes(source, target)
    if (apply) {
      await rename(staging, join(target, 'sessions'))
      staging = undefined
    }
    return counts
  } finally {
    if (staging) await rm(staging, { recursive: true, force: true })
  }
}

if (process.argv[1] !== undefined && import.meta.filename === resolve(process.argv[1])) {
  const { values } = parseArgs({ options: { source: { type: 'string' }, apply: { type: 'boolean', default: false } } })
  if (!values.source || !isAbsolute(values.source)) throw new Error('Pass --source <absolute path to a trusted, offline Harness home backup>.')
  const target = inkstonePreviewState().home
  const counts = await importInkstoneHistory(values.source, target, values.apply)
  console.log(`${values.apply ? 'Imported' : 'Checked'} ${counts.sessions} sessions (${counts.generations} generations).`)
  if (!values.apply) console.log(`Dry run. Add --apply to copy session logs to ${join(target, 'sessions')}.`)
}
