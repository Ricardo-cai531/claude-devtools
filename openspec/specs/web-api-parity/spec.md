# web-api-parity Specification

## Purpose
Track parity between the Electron preload API and browser-mode HTTP adapter, including explicit degradation for desktop-only features.

## Requirements
### Requirement: Web API parity audit
系统 SHALL 维护浏览器模式 API 覆盖审计，确保 renderer 使用的 API 在 HTTP 模式下有明确支持或降级策略。

#### Scenario: HTTP client route exists
- **WHEN** `HttpAPIClient` 调用某个 HTTP endpoint
- **THEN** 主进程 HTTP route registration 中存在对应 route
- **THEN** 如果该能力在 Web 模式不可支持，HTTP client 和 UI MUST 使用明确降级策略而不是调用缺失 endpoint

#### Scenario: Renderer avoids direct preload dependency
- **WHEN** renderer 业务代码需要调用应用 API
- **THEN** 它通过统一 `api` adapter 调用
- **THEN** 它不得直接依赖 `window.electronAPI`，除非该代码属于明确 Electron-only 的窗口控制 UI

### Requirement: Web context API coverage
系统 SHALL 在浏览器模式下提供 context list、active context 和 context switch 的 HTTP 等价能力或安全 local-only 降级。

#### Scenario: Browser initializes context system
- **WHEN** browser-mode renderer 初始化 context system
- **THEN** `/api/contexts` 返回可用 contexts
- **THEN** `/api/contexts/active` 返回当前 active context id
- **THEN** 初始化不会因为缺失 context HTTP route 而报错

#### Scenario: Browser switches context
- **WHEN** browser-mode renderer 请求切换 context
- **THEN** `/api/contexts/switch` 切换到目标 context 或返回可理解错误
- **THEN** renderer 显示失败原因并保持当前 context 状态一致

### Requirement: Web-only degradation registry
系统 SHALL 对 Electron-only 能力在浏览器模式下提供一致的禁用态、说明或 no-op 响应。

#### Scenario: Browser opens local path
- **WHEN** browser-mode user triggers an action that would open a local path in the OS shell
- **THEN** the UI indicates the action is unavailable in browser mode or the API returns a clear unsupported error

#### Scenario: Browser uses update controls
- **WHEN** browser-mode user sees app update controls
- **THEN** controls are hidden, disabled, or produce a clear unsupported message

#### Scenario: Browser controls HTTP server
- **WHEN** browser-mode user views HTTP server controls
- **THEN** the UI communicates that the server is already running for the current page
- **THEN** start/stop controls do not imply the browser can stop its own serving backend

#### Scenario: Browser memory open-in actions
- **WHEN** browser-mode user opens memory file actions
- **THEN** copy-path remains available if supported
- **THEN** editor/open-in actions that require server-side desktop integration are disabled or return a clear unsupported error

