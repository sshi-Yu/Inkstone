---
kind: upgrade-guide
description: "Ink retains the Session Controller `/client/directories` entry. Client plugins with a Session can read its working directory directly."
---

# Read working directories from a Session

English | [中文](guide.zh.md)

## Change

Ink keeps `@deepseek-ai/dsh-api-session-controller/client/directories` for pinned workspace tabs. Existing callers need no change. Plugins with a Session can optionally switch to `ISession` as follows.

## Migration

1. If migrating, remove the old import. Use `ctx.sessions.binding(sessionId)?.session` to borrow a retained Session. For a list row without a binding, use step 3 without opening a Session.
2. Replace `sessionDirectory(sessions, sessionId)` and `effectiveSessionDirectory(sessions, sessionId)` with `session.workingDirectory()` and `session.executionWorkingDirectory()`, respectively. Update `ISession` test doubles accordingly. For the host details previously returned by `sessionWorkingDirectoryHost`, use `useProjection('workingDirectoryHost')` in Session components. Outside components, read `session?.projections.faceOf('workingDirectoryHost').getSnapshot()` and accept only an object with a nonempty string `id` and a string `cwd`. Treat other values as no remote selection. Import `WorkingDirectoryHost` from `@deepseek-ai/dsh-working-directory/types`.
3. Import the path helpers from `@deepseek-ai/dsh-util-workspace-path`. Replace `selectSessionDirectory(state, sessionId)` with `listedWorkingDirectory(state, sessionId)`. In Session components, subscribe with `resolveWorkingDirectory(useProjection('workingDirectory'), useSession(s => s.cwd))`.
4. Build the plugin and check file previews after changing the working directory. With a remote execution host selected, check that `@` picks resolve to absolute paths on that host.
