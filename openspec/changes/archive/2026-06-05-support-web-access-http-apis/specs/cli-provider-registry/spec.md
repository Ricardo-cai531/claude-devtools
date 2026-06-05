## ADDED Requirements

### Requirement: HTTP provider registry access
系统 SHALL 在 HTTP/browser 模式下暴露已注册 CLI provider 列表，且结果与 Electron IPC provider registry 保持一致。

#### Scenario: Browser requests provider list
- **WHEN** browser-mode renderer requests `/api/providers`
- **THEN** the system returns provider info from `ProviderRegistry`
- **THEN** the response includes provider identifiers and display names for `claude-code` and `codeagent`

#### Scenario: Unsupported provider is not returned
- **WHEN** a provider is not registered in `ProviderRegistry`
- **THEN** `/api/providers` MUST NOT include that provider

### Requirement: HTTP provider cache clearing
系统 SHALL 在 HTTP/browser 模式下提供清理 provider 相关缓存的入口。

#### Scenario: Browser clears provider caches
- **WHEN** browser-mode renderer requests provider cache clearing after a provider switch
- **THEN** the HTTP route clears the same provider-sensitive caches as the Electron IPC route
- **THEN** the route returns a successful response when clearing completes
