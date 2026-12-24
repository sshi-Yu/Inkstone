/** Session directory selectors for workspace tabs and callers that hold only a Session id. */
import { listedWorkingDirectory, resolveWorkingDirectory } from '@deepseek-ai/dsh-util-workspace-path'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { WorkingDirectoryHost } from '@deepseek-ai/dsh-working-directory/types'
import type { ISessions } from './contract/sessions.ts'
import type { SessionListState } from './sessions/service.ts'
import { isWorkingDirectoryHost } from './sessions/directories.ts'

export type { WorkingDirectoryHost } from '@deepseek-ai/dsh-working-directory/types'

/**
 * Select a Session's local directory from a list snapshot, for `useSessions` selectors.
 * Callers that follow the selected execution host use {@link effectiveSessionDirectory}
 * instead; the header directory stays the original project.
 * @param state - the sessions list snapshot.
 * @param sessionId - the Session whose directory is selected.
 * @returns the projected `workingDirectory`, else the header directory, else undefined for an unknown row.
 */
export function selectSessionDirectory(state: SessionListState, sessionId: SessionId): string | undefined {
  const snapshots = state.projectionsBySession
  const projected = Object.hasOwn(snapshots, sessionId) ? snapshots[sessionId]?.values.workingDirectory : undefined
  return resolveWorkingDirectory(projected, listedWorkingDirectory(state, sessionId))
}

/**
 * Read a Session's local directory at gesture time: the connected Session's projection face first, then the list snapshot.
 * @param sessions - the sessions service.
 * @param sessionId - the Session whose local directory is read.
 * @returns the local directory, or undefined when unknown.
 */
export function sessionDirectory(sessions: ISessions, sessionId: SessionId): string | undefined {
  const live: unknown = sessions.binding(sessionId)?.session.projections.faceOf('workingDirectory').getSnapshot()
  return (typeof live === 'string' ? live : undefined) ?? selectSessionDirectory(sessions.list.getSnapshot(), sessionId)
}

/**
 * Read the non-local execution host projected for an open Session.
 * `workingDirectoryHost` is excluded from Session summaries, so only an open Session binding carries it.
 * @param sessions - the sessions service.
 * @param sessionId - the Session whose execution-host selection is read.
 * @returns `{ id, cwd }` when a remote execution host is selected on an open Session, otherwise `null`.
 */
export function sessionWorkingDirectoryHost(sessions: ISessions, sessionId: SessionId): WorkingDirectoryHost | null {
  const live: unknown = sessions.binding(sessionId)?.session.projections.faceOf('workingDirectoryHost').getSnapshot()
  return isWorkingDirectoryHost(live) ? { id: live.id, cwd: live.cwd } : null
}

/**
 * Read the effective directory a Session's tool calls and `@` file references resolve against:
 * the selected execution host's `cwd` when one is active on an open Session, otherwise the local Session directory.
 * @param sessions - the sessions service.
 * @param sessionId - the Session whose effective directory is read.
 * @returns the effective working directory, or undefined when unknown.
 */
export function effectiveSessionDirectory(sessions: ISessions, sessionId: SessionId): string | undefined {
  const host = sessionWorkingDirectoryHost(sessions, sessionId)
  if (host !== null) return host.cwd
  return sessionDirectory(sessions, sessionId)
}
