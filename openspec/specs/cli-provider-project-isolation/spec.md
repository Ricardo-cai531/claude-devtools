# cli-provider-project-isolation Specification

## Purpose
TBD - created by archiving change isolate-cli-provider-project-state. Update Purpose after archive.
## Requirements
### Requirement: Provider-scoped project discovery
The system SHALL list projects from the selected CLI provider's project directory only. Browser-mode project and repository-group requests MUST include the selected `cliType`, and the UI MUST show a provider-specific empty state when that provider's directory is unavailable.

#### Scenario: Switching from Claude Code to CodeAgent
- **WHEN** the user changes the selected CLI provider from `claude-code` to `codeagent`
- **THEN** the project list and repository groups are loaded from the CodeAgent provider directory
- **AND** Claude Code projects are not displayed unless they also exist in the CodeAgent provider directory

#### Scenario: Selected provider directory is missing
- **WHEN** the selected CLI provider's project directory does not exist
- **THEN** the system displays an empty project list for that provider
- **AND** the system MUST NOT fall back to another provider's project directory

#### Scenario: Browser loads CodeAgent projects
- **WHEN** the selected CLI provider is `codeagent` in browser mode
- **THEN** project and repository group HTTP requests include `cliType=codeagent`
- **AND** Claude Code projects are not returned unless they also exist under the CodeAgent provider directory

#### Scenario: Browser project discovery uses selected provider
- **WHEN** browser-mode renderer loads projects while `selectedCliType` is `codeagent`
- **THEN** the HTTP project and repository-group requests include `cliType=codeagent`
- **AND** returned projects are decoded and displayed as CodeAgent projects

#### Scenario: Browser project directory is unavailable
- **WHEN** browser-mode renderer receives an empty or failed project response for the selected provider because its directory is unavailable
- **THEN** the project area displays a provider-specific configuration prompt
- **AND** the system MUST NOT silently show Claude Code projects as fallback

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

### Requirement: Provider-scoped caches and snapshots
The system SHALL partition provider-specific caches and restored UI state by CLI provider. Browser-mode provider switching MUST clear stale provider-scoped renderer and main-process caches before loading the new provider's project data.

#### Scenario: Restoring local context for CodeAgent
- **WHEN** the active context is `local` and the selected CLI provider is `codeagent`
- **THEN** the restored context snapshot is loaded from the `local` and `codeagent` namespace
- **AND** a `local` snapshot captured while `claude-code` was selected is ignored

#### Scenario: Reusing search cache
- **WHEN** a global search is performed after switching from `claude-code` to `codeagent`
- **THEN** cached Claude Code project lists are not reused for the CodeAgent search
- **AND** search results only include sessions from the selected provider

#### Scenario: Browser provider switch clears stale data
- **WHEN** browser-mode user switches from `claude-code` to `codeagent`
- **THEN** existing project list, repository groups, selected sessions, tabs, stats and search data from `claude-code` are cleared or namespaced away
- **AND** CodeAgent data loading starts from a clean provider-scoped state

#### Scenario: Browser loads provider-scoped statistics
- **WHEN** the user opens statistics in browser mode
- **THEN** the statistics HTTP request includes the selected `cliType`
- **AND** aggregated totals and breakdowns contain only sessions from that provider

### Requirement: Provider-scoped tab validation
The system SHALL validate restored session tabs against projects and worktrees from the selected CLI provider.

#### Scenario: Previous provider tabs are open
- **WHEN** the user switches from `claude-code` to `codeagent`
- **THEN** session tabs from Claude Code are closed or omitted unless they are valid in the CodeAgent project set
- **AND** the active tab and selected session are cleared or restored from the CodeAgent provider namespace
