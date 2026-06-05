## MODIFIED Requirements

### Requirement: 浏览器模式数据加载
系统 SHALL 让浏览器模式 renderer 通过 HTTP API 加载项目、会话、详情、搜索、子代理和统计数据。浏览器模式打开 session MUST 独立通过 HTTP 加载完整会话历史，不得依赖 Electron 桌面端 IPC 先打开同一 session 或预热缓存。

#### Scenario: 加载当前 provider 的项目
- **WHEN** 当前选择的 CLI provider 是 `codeagent`
- **THEN** 浏览器模式项目请求包含 `cliType=codeagent`
- **THEN** 系统返回 CodeAgent provider 对应的项目或 repository groups

#### Scenario: 加载会话详情
- **WHEN** 用户在浏览器模式打开某个 session
- **THEN** renderer 通过 HTTP 请求 session detail、metrics、waterfall、groups 和 subagent 数据
- **THEN** 每个 provider 相关请求都携带拥有该 session 的 `cliType`
- **AND** HTTP session detail 响应包含与桌面 IPC 路径等价的 conversation chunks 和 session metadata

#### Scenario: 浏览器首次打开 session
- **WHEN** 浏览器模式 renderer 在桌面端未预先打开该 session 的情况下点击 session
- **THEN** HTTP route 读取并解析该 session 的 JSONL 文件
- **AND** UI 显示该 session 的对话历史而不是错误的 "No conversation history" 空态

#### Scenario: 加载统计面板
- **WHEN** 用户在浏览器模式打开统计面板
- **THEN** renderer 通过 HTTP 请求当前 provider 的统计数据
- **THEN** 统计结果不得混入其他 provider 的 session 数据
