## MODIFIED Requirements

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

## ADDED Requirements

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
