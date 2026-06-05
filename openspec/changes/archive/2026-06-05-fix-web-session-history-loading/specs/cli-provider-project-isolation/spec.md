## MODIFIED Requirements

### Requirement: Provider-scoped session resolution
系统 SHALL 使用当前选中的 CLI provider 解析 sessions、session details、metrics、waterfall data、conversation groups、subagents 和 todo data。HTTP routes 与 Electron IPC handlers MUST 在每个读取、解析、解析子代理、缓存或派生 session 数据的服务边界传递选中的 `cliType`。

#### Scenario: Opening a CodeAgent session
- **WHEN** 当前选中的 CLI provider 是 `codeagent`，并且用户从 CodeAgent 项目打开一个 session
- **THEN** session JSONL、metadata、parsed detail、subagents 和 todos 都从 CodeAgent provider 路径解析
- **AND** 即使 Claude Code 中存在相同 project ID 或 session ID，也不得使用 Claude Code 的 session 文件

#### Scenario: HTTP parses CodeAgent session detail
- **WHEN** 浏览器模式请求 `GET /api/projects/:projectId/sessions/:sessionId?cliType=codeagent`
- **THEN** HTTP route 将 `codeagent` 传给 session metadata lookup、session parsing、subagent resolution 和 session-detail cache lookup
- **AND** 返回的 detail 基于 CodeAgent session messages 构建，不依赖 Electron IPC 缓存状态

#### Scenario: Refreshing a session after provider switch
- **WHEN** 切换 provider 后触发 in-place refresh
- **THEN** refresh request 使用拥有当前 active session 的 provider
- **AND** 上一个 provider 的 stale response MUST NOT 覆盖当前 provider 的 session detail

#### Scenario: Browser loads session detail after provider switch
- **WHEN** 用户在浏览器模式切换 provider 并打开 session
- **THEN** session detail、metrics、groups、waterfall、subagent 和 search HTTP requests 使用 active provider 的 `cliType`
- **AND** 上一个 provider 的 stale responses MUST NOT 覆盖当前 provider state
