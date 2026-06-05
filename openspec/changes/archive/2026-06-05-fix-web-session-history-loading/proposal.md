## 为什么

网页端可以点击项目和会话，但会话内容会显示为 “No conversation history”；只有桌面版先点击同一个会话后，网页端才可能显示内容。这说明浏览器 HTTP 路径没有独立完成会话详情解析，而是被桌面 IPC 路径预热的缓存掩盖了问题。

初步排查发现：桌面 IPC 的 `get-session-detail` 会把当前 `cliType` 传给会话 metadata 查找、`sessionParser.parseSession(...)` 和 `subagentResolver.resolveSubagents(...)`；但网页端 HTTP 的 session detail route 只在 metadata/cache 部分使用了 `cliType`，后续解析和子代理解析可能回退到默认 provider。对于 CodeAgent 会话，这会导致 HTTP 能找到 session 外壳，却解析不到正确 JSONL 内容，于是渲染为空历史。

## 变更内容

- 修复网页端点击项目/会话后无法独立加载完整会话历史的问题。
- 让 HTTP session detail 路由和桌面 IPC 保持一致：metadata 查找、JSONL 解析、subagent 解析、缓存 key 都必须使用同一个 `cliType`。
- 保持 provider 隔离：CodeAgent 会话只能从 CodeAgent 数据目录解析，Claude Code 会话只能从 Claude Code 数据目录解析。
- 增加回归测试，覆盖网页端 HTTP session detail 在未经过桌面端预热缓存时也能返回完整 chunks。
- 保持 UI 交互不变，只修正网页端数据加载结果。

## 能力

### 新增能力

无。

### 修改能力

- `web-access-http-api`：网页端 session 选择必须通过 HTTP 独立加载完整会话历史，不能依赖桌面端 IPC 或缓存预热。
- `cli-provider-project-isolation`：provider-scoped session resolution 必须覆盖 HTTP 的解析、子代理解析和缓存访问，不只是项目/session metadata 查找。

## 影响

- 主要影响 `src/main/http/sessions.ts`。
- 可能影响 `src/renderer/api/httpClient.ts`，如果需要补齐 HTTP refresh fingerprint 与 IPC 的一致性。
- 需要新增或更新 HTTP/session/provider 相关测试。
- 不涉及数据迁移，不改变 Electron IPC 的既有行为。
