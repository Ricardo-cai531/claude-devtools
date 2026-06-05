## 背景

renderer 在桌面端和网页端复用同一套 Zustand store action，但底层 API 不同：

- 桌面端通过 `src/main/ipc/sessions.ts` 的 IPC handler 加载会话。
- 网页端通过 `src/main/http/sessions.ts` 的 HTTP route 加载会话。

当前桌面 IPC 的 `get-session-detail` 已经把有效 provider 传给：

- `projectScanner.getSessionWithOptions(...)`
- `sessionParser.parseSession(...)`
- `subagentResolver.resolveSubagents(...)`
- `DataCache.buildKey(...)`

而 HTTP 的 `GET /api/projects/:projectId/sessions/:sessionId` route 虽然提取了 `cliType`，并用于 session metadata 和 cache key，但后续 `sessionParser.parseSession(...)` 与 `subagentResolver.resolveSubagents(...)` 没有显式传入 `cliType`。这会造成网页端加载链路前后 provider 不一致：先用 CodeAgent 找到 session metadata，随后又用默认 Claude Code provider 去解析 JSONL，最终得到空详情或错误详情。

这也解释了用户观察到的现象：桌面端先打开后，IPC 路径可能把正确 session detail 写入共享缓存；网页端再访问时命中缓存，因此看起来“桌面版点过之后 web 才能展示”。

## 目标 / 非目标

**目标：**

- 网页端点击项目和 session 后，可以在未经过桌面端点击的情况下直接显示完整对话历史。
- HTTP session detail 行为与 IPC session detail 行为保持 provider 传递一致。
- 防止 CodeAgent 与 Claude Code 中相同 projectId/sessionId 互相串读。
- 增加测试覆盖，避免 HTTP route 再次遗漏 `cliType`。

**非目标：**

- 不重做 tab/sidebar 交互。
- 不改 provider 切换的整体 UX。
- 不重构 parser、chunk builder 或 session 数据模型。
- 不新增新的网络协议。

## 决策

1. 以桌面 IPC 行为作为网页端 HTTP parity 的参照。

   IPC 路径当前可以正确加载会话，因此 HTTP route 应当对齐 IPC 的 provider-aware 服务调用，而不是在 renderer 层增加 web-only workaround。

2. 在 HTTP route 的服务边界修复 provider 传递。

   `extractCliType(request)` 得到的 `cliType` 必须传入所有会读取 provider-scoped 文件的服务，包括 `sessionParser.parseSession(...)`、`subagentResolver.resolveSubagents(...)`，以及需要审计的 groups、metrics、waterfall、subagent detail、search、sessions-by-id 等相邻 route。

3. 回归测试优先覆盖 HTTP route。

   这个 bug 的根因在 HTTP 与 IPC 的分叉处。测试应证明 `GET /api/projects/:projectId/sessions/:sessionId?cliType=codeagent` 会把 `codeagent` 传给 metadata lookup、parser、subagent resolver，并且在 cache 为空时也能返回 chunks。

4. 保留 renderer 的 stale response 防护。

   现有 renderer 已经在异步结果写入前检查 `selectedCliType` 是否变化。实现时应保留这类防护，只在发现 request construction 或 loading state 缺陷时补充 renderer 测试。

## 风险 / 权衡

- [风险] 现有 HTTP 测试 mock 可能没有覆盖 `cliType` 参数。-> 更新 mock 并增加参数断言。
- [风险] 某些 detail-adjacent route 仍可能遗漏 `cliType`。-> 把 route 审计列入任务，不只修 session detail 主 route。
- [风险] 缓存 key 若遗漏 provider，仍可能掩盖错误。-> 检查所有 HTTP session detail 相关 `DataCache.buildKey(...)` 使用。
- [风险] HTTP 返回 `null` 时 UI 仍显示通用空态。-> 本变更先修正确数据加载；如仍需要更明确错误态，可后续单独设计。
