/** Workspace pins belong to the project and checkout, not to the Session that opened them. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import { selectSessionDirectory } from '@deepseek-ai/dsh-api-session-controller/client/directories'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { fileAddressFor } from '@deepseek-ai/dsh-util-workspace-path'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { workspaceKey } from './search-preferences.ts'
import { isRelativeFile, relativeFileOf } from './store.ts'

/**
 * Keep only unique workspace-relative names, in the order the reader pinned them.
 * @param stored - Browser-local pin lists, keyed by project and working directory.
 * @returns The nonempty lists with usable file names.
 */
export function readProjectFiles(stored: unknown): Map<string, Set<string>> {
  const projects = new Map<string, Set<string>>()
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return projects
  for (const [key, paths] of Object.entries(stored)) {
    if (!Array.isArray(paths)) continue
    const files = new Set(paths.filter(isRelativeFile))
    if (files.size) projects.set(key, files)
  }
  return projects
}

/**
 * Rebind pinned paths to the selected Session when its directory and workspace membership arrive.
 * @param ctx - plugin scope owning the sidebar, Session list and workspaces.
 * @returns disposer for the provider and its subscriptions.
 */
export function registerProjectFiles(ctx: Context): () => void {
  const { sidebarRight, sidebarRightTabs, workspaces, sessions } = ctx
  const stored = createSnapshotStore<unknown>({}, { persist: { name: 'dsh.sidebar-files.pins.v1' } })
  const projects = readProjectFiles(stored.getSnapshot())
  const project = (sessionId: SessionId) => {
    const root = selectSessionDirectory(sessions.list.getSnapshot(), sessionId)
    if (!root) return undefined
    const list = workspaces.list.getSnapshot()
    if (list.phase !== 'ready') return undefined
    const workspace = list.items.find(item => item.sessionIds.includes(sessionId))
    const directory = workspaceKey(root)
    const key = workspace ? JSON.stringify(['workspace', workspace.workspaceId, directory]) : JSON.stringify(['session', sessionId, directory])
    return { root, key }
  }
  const unregister = sidebarRight.registerResourcePins({
    eligible(sessionId, address) {
      const scope = project(sessionId)
      return scope !== undefined && relativeFileOf(address, sessionId, scope.root) !== undefined
    },
    change(sessionId, address, pinned) {
      const scope = project(sessionId)
      if (!scope) return
      const path = relativeFileOf(address, sessionId, scope.root)
      if (!path) return
      const paths = projects.get(scope.key) ?? new Set<string>()
      if (pinned) paths.add(path)
      else paths.delete(path)
      if (paths.size) projects.set(scope.key, paths)
      else projects.delete(scope.key)
      stored.set(Object.fromEntries(Array.from(projects, ([key, files]) => [key, [...files]])))
    },
    addresses(sessionId) {
      const scope = project(sessionId)
      if (!scope) return []
      return Array.from(projects.get(scope.key) ?? [], path => fileAddressFor(sessionId, scope.root, path))
    },
  })
  let previous: string | undefined
  const restore = (): void => {
    const sessionId = sidebarRight.mounted.getSnapshot()
    if (sessionId !== undefined) sidebarRight.restorePins(sessionId)
  }
  const sync = (): void => {
    const sessionId = sidebarRight.mounted.getSnapshot()
    const key = sessionId && project(sessionId)?.key
    if (key === previous) return
    previous = key
    restore()
  }
  const releases = [sessions.list.subscribe(sync), workspaces.list.subscribe(sync), sidebarRightTabs.subscribe(restore)]
  sync()
  return () => {
    for (const release of releases) release()
    unregister()
  }
}
