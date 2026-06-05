# cli-selector-ui Specification

## Purpose
TBD - created by archiving change multi-cli-support. Update Purpose after archive.
## Requirements
### Requirement: CLI provider selector component
系统 SHALL 提供 CLI 工具选择器 UI 组件，允许用户在已注册的 CLI provider 之间切换。选择器 MUST 显示所有可用 provider 的 `displayName`。选择器 MUST 在 Electron 桌面模式和浏览器端口访问模式下都可见，且不得被窗口控制、启动项或 native dialog 等 Electron-only 条件隐藏。

#### Scenario: Display available providers
- **WHEN** 应用加载完成，ProviderRegistry 包含 claude-code 和 codeagent
- **THEN** 选择器显示 "Claude Code" 和 "CodeAgent" 两个选项

#### Scenario: Default selection
- **WHEN** 用户首次打开应用
- **THEN** 选择器默认选中 "Claude Code"

#### Scenario: Browser mode displays selector
- **WHEN** 用户通过 HTTP 端口在浏览器中打开应用
- **THEN** 选择器显示 "Claude Code" 和 "CodeAgent" 两个选项
- **AND** 用户可以在浏览器模式下切换 provider

### Requirement: Provider selection persists in Zustand store
系统 SHALL 在 Zustand store 中维护当前选中的 `CliType`。切换 provider MUST 更新 store 状态，并触发项目列表和 session 列表的重新加载。在浏览器模式下，切换 provider MUST 通过统一 `api` adapter 清理 provider 缓存并刷新项目和 repository groups。

#### Scenario: Switch provider updates store
- **WHEN** 用户从 "Claude Code" 切换到 "CodeAgent"
- **THEN** store 中 `selectedCliType` 更新为 `'codeagent'`

#### Scenario: Switch provider reloads projects
- **WHEN** `selectedCliType` 更新为 `'codeagent'`
- **THEN** 触发 `scanProjects('codeagent')` IPC 调用，项目列表更新为 CodeAgent 的项目

#### Scenario: Browser switch reloads provider data
- **WHEN** 浏览器模式下用户从 "Claude Code" 切换到 "CodeAgent"
- **THEN** renderer 通过 HTTP adapter 清理 provider 缓存
- **AND** 后续项目和 repository groups 请求携带 `cliType=codeagent`

### Requirement: CLI selector loading and error states
系统 SHALL 为 CLI provider selector 提供加载态、错误态和重试能力，避免 provider 列表加载失败时选择器消失或不可理解。

#### Scenario: Provider selector loading
- **WHEN** provider 列表正在加载
- **THEN** selector 显示加载状态或禁用态
- **AND** 不显示误导性的空 provider 列表

#### Scenario: Provider selector retry
- **WHEN** provider 列表加载失败
- **THEN** selector 区域显示错误原因
- **AND** 用户可以触发重新加载 provider 列表

### Requirement: Sidebar project list grouped by provider
系统 SHALL 在 Sidebar 中按 CLI provider 分组展示项目列表。每个分组 MUST 显示 provider 的 `displayName` 作为组标题。

#### Scenario: Show grouped projects
- **WHEN** 两个 provider 都有项目数据
- **THEN** Sidebar 显示两个分组：标题 "Claude Code" 下列出 Claude 项目，标题 "CodeAgent" 下列出 CodeAgent 项目

#### Scenario: Provider with no projects
- **WHEN** 某个 provider 的基路径不存在或无项目
- **THEN** 该 provider 分组显示为空或显示 "暂无项目" 提示

### Requirement: IPC channels accept CliType parameter
所有涉及项目扫描和 session 加载的 IPC channel SHALL 接受 `cliType` 参数。Main 进程根据 `cliType` 从 ProviderRegistry 获取对应 provider，使用其路径配置执行操作。

#### Scenario: Scan projects with CLI type
- **WHEN** renderer 发送 `scan-projects` IPC 消息，参数包含 `cliType: 'codeagent'`
- **THEN** main 进程使用 CodeAgent provider 的 `getProjectsBasePath()` 扫描 `~/.cac/projects/`

#### Scenario: Load session with CLI type
- **WHEN** renderer 发送 `get-session-detail` IPC 消息，参数包含 `cliType: 'codeagent'`
- **THEN** main 进程使用 CodeAgent provider 的配置解析 session 文件

#### Scenario: Backward compatible without CLI type
- **WHEN** IPC 消息未包含 `cliType` 参数
- **THEN** 默认使用 `'claude-code'`，保持向后兼容

### Requirement: Provider indicator in session view
系统 SHALL 在 session 详情视图中显示当前 session 来源的 CLI provider 标识。MUST 包含 provider 的 `displayName` 和可选的图标/颜色区分。

#### Scenario: Show provider badge in session header
- **WHEN** 用户查看来自 CodeAgent 的 session
- **THEN** session 标题区域显示 "CodeAgent" 徽章

### Requirement: Provider-specific session metadata display
系统 SHALL 根据 provider 类型展示特有的 session 元数据：
- CodeAgent：自定义标题（`custom-title`）、PR 链接（`pr-link`）、标签（`tag`）、模式（`mode`）
- Claude Code：现有元数据展示

#### Scenario: Show CodeAgent custom title
- **WHEN** CodeAgent session 包含 `custom-title` entry
- **THEN** session 列表和详情中使用自定义标题替代默认标题

#### Scenario: Show PR link
- **WHEN** CodeAgent session 包含 `pr-link` entry
- **THEN** session 详情中显示可点击的 PR 链接

### Requirement: Lazy loading per provider
系统 SHALL 采用惰性扫描策略：只在用户首次选择某个 provider 时才扫描其项目目录，避免应用启动时扫描所有 provider 的路径。

#### Scenario: First time selecting CodeAgent
- **WHEN** 用户首次切换到 "CodeAgent" provider
- **THEN** 触发 CodeAgent 项目扫描，显示加载状态

#### Scenario: Return to previously loaded provider
- **WHEN** 用户切换回之前已加载过的 "Claude Code" provider
- **THEN** 直接使用缓存的项目列表，不重新扫描（除非用户手动刷新）
