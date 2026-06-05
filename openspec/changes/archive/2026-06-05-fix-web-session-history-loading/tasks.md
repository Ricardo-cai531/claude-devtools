## 1. 诊断 HTTP 与 IPC 差异

- [x] 1.1 对比 `src/main/http/sessions.ts` 与 `src/main/ipc/sessions.ts`，确认 session detail、groups、metrics、waterfall、subagent 相关流程中的 `cliType` 传递差异。
- [x] 1.2 复现或用测试模拟网页端在桌面端未预热缓存时打开 CodeAgent session 返回空历史的问题。
- [x] 1.3 审计 session detail cache key 与 fingerprint 处理，确认缓存不会跨 provider 复用。

## 2. 修复 HTTP Session Detail

- [x] 2.1 将 HTTP session detail route 提取到的 `cliType` 传入 `sessionParser.parseSession(...)`。
- [x] 2.2 将同一个 `cliType` 传入 `subagentResolver.resolveSubagents(...)`，并修复其他读取 provider-scoped 文件的 detail-adjacent 调用。
- [x] 2.3 保持 HTTP session detail cache/fingerprint 与 IPC provider-scoped 行为一致。
- [x] 2.4 审计并修复 HTTP metrics、waterfall、groups、subagent detail、search、sessions-by-id route 中遗漏 `cliType` 的服务调用。

## 3. 回归测试

- [x] 3.1 新增或更新 HTTP route 测试，证明 `GET /api/projects/:projectId/sessions/:sessionId?cliType=codeagent` 会把 `codeagent` 传给 metadata lookup、parser 和 subagent resolver。
- [x] 3.2 增加 cache 为空时 HTTP session detail 仍能返回 chunks 的测试。
- [x] 3.3 增加 wrong-provider 回归场景，证明默认 Claude Code fallback 不会被用于 CodeAgent session。
- [x] 3.4 只有当实现改动涉及 request construction 或 loading state 时，才补充 renderer/HTTP client 测试。

## 4. 验证

- [x] 4.1 运行新增 focused tests。
- [x] 4.2 运行相关 HTTP/session/provider tests。
- [x] 4.3 运行 `pnpm typecheck`。
- [x] 4.4 运行 `pnpm audit:cac`。
