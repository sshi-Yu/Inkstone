---
kind: upgrade-guide
description: "Ink 保留 Session Controller 的 `/client/directories` 入口。持有 Session 的客户端插件可以直接读取工作目录。"
---

# 从单个 Session 读取工作目录

[English](guide.md) | 中文

## 变更

Ink 保留 `@deepseek-ai/dsh-api-session-controller/client/directories`，工作区固定标签仍使用列表选择器。已有插件无需修改。持有 Session 的插件可以按以下步骤改用 `ISession`。

## 迁移

1. 迁移时删除旧导入。用 `ctx.sessions.binding(sessionId)?.session` 取得已持有的 Session。仅有列表行时，直接按第 3 步读取，不必打开会话。
2. 将 `sessionDirectory(sessions, sessionId)` 和 `effectiveSessionDirectory(sessions, sessionId)` 分别替换为 `session.workingDirectory()` 和 `session.executionWorkingDirectory()`，并同步更新 `ISession` 测试替身。原来通过 `sessionWorkingDirectoryHost` 获取主机信息的 Session 组件改用 `useProjection('workingDirectoryHost')`。组件外读取 `session?.projections.faceOf('workingDirectoryHost').getSnapshot()`，仅接受 `id` 为非空字符串且 `cwd` 为字符串的对象，其他情况按未选中远程主机处理。`WorkingDirectoryHost` 类型从 `@deepseek-ai/dsh-working-directory/types` 导入。
3. 从 `@deepseek-ai/dsh-util-workspace-path` 导入路径函数。将 `selectSessionDirectory(state, sessionId)` 换成 `listedWorkingDirectory(state, sessionId)`。在 Session 组件中用 `resolveWorkingDirectory(useProjection('workingDirectory'), useSession(s => s.cwd))` 订阅当前会话。
4. 构建插件，切换工作目录后检查文件预览。选定远程执行主机时，确认 `@` 文件引用解析为主机上的绝对路径。
