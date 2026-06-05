## MODIFIED Requirements

### Requirement: Auto-registration of built-in providers
系统 SHALL 在应用启动时自动注册所有内置 provider（ClaudeCodeProvider、CodeAgentProvider），无需手动配置。Electron 主进程和 standalone/browser HTTP server 启动入口都 MUST 完成 provider 注册，确保 `/api/providers` 和 renderer selector 均可列出内置 provider。

#### Scenario: Application starts with providers registered
- **WHEN** 应用主进程初始化完成
- **THEN** `ProviderRegistry` 中已包含 `'claude-code'` 和 `'codeagent'` 两个 provider

#### Scenario: Browser HTTP server starts with providers registered
- **WHEN** standalone 或浏览器访问用 HTTP server 初始化完成
- **THEN** `/api/providers` 返回 `'claude-code'` 和 `'codeagent'`
- **AND** renderer provider selector 不因 registry 为空而隐藏

## ADDED Requirements

### Requirement: Provider registry errors are recoverable in Web runtime
系统 SHALL 在浏览器模式下将 provider registry 或 `/api/providers` 加载失败显示为可恢复错误。失败 MUST 不阻止主题和基础布局初始化。

#### Scenario: Provider registry HTTP failure
- **WHEN** 浏览器模式请求 `/api/providers` 失败
- **THEN** UI 显示 provider 加载失败
- **AND** 用户可以重试加载 provider 列表
- **AND** 应用仍显示基础布局和主题
