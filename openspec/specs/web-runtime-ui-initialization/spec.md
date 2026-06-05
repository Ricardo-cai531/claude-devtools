# web-runtime-ui-initialization Specification

## Purpose
Ensure browser-mode renderer startup initializes theme, provider selection, root configuration, and first-screen empty states without Electron preload.

## Requirements
### Requirement: Browser runtime initializes app config and theme
系统 SHALL 在没有 `window.electronAPI` 的浏览器端口访问模式下，通过 HTTP adapter 加载应用配置并应用主题。主题初始化 MUST 不依赖 Electron preload。

#### Scenario: Browser applies configured light theme
- **WHEN** 浏览器模式启动且 `/api/config` 返回 `general.theme: "light"`
- **THEN** renderer 应用 light 主题
- **AND** 页面不得固定停留在 dark/黑色默认主题

#### Scenario: Browser config loading fails visibly
- **WHEN** 浏览器模式启动且 `/api/config` 请求失败
- **THEN** 系统显示可恢复配置加载错误或使用明确默认主题
- **AND** CLI selector 和基础导航仍可继续尝试加载

### Requirement: Browser runtime shows provider selector
系统 SHALL 在浏览器模式首屏显示 CLI provider selector。Selector MUST 使用统一 `api` adapter 获取 provider 列表，并且不得被 Electron-only 条件隐藏。

#### Scenario: Browser shows Claude and CodeAgent options
- **WHEN** 浏览器模式启动且 `/api/providers` 返回 Claude Code 和 CodeAgent
- **THEN** UI 显示可切换的 "Claude Code" 和 "CodeAgent" 选项
- **AND** 用户可以选择 CodeAgent

#### Scenario: Provider list failure is actionable
- **WHEN** 浏览器模式 `/api/providers` 请求失败
- **THEN** UI 显示 provider 加载失败说明
- **AND** UI 提供重试入口或保留默认 provider 可继续加载

### Requirement: Browser runtime supports root path configuration
系统 SHALL 在浏览器模式提供可用的数据 root 配置入口。该入口 MUST 接收服务端机器上的绝对路径，调用 HTTP 校验，并保存到当前 CLI provider 对应的配置字段。

#### Scenario: Configure Claude Code root in browser
- **WHEN** 当前 provider 是 `claude-code` 且用户输入有效 root 路径
- **THEN** 系统通过 HTTP 保存 `general.claudeRootPath`
- **AND** 保存后刷新 Claude Code 项目和 repository groups

#### Scenario: Configure CodeAgent root in browser
- **WHEN** 当前 provider 是 `codeagent` 且用户输入有效 root 路径
- **THEN** 系统通过 HTTP 保存 `general.codeAgentRootPath`
- **AND** 保存后刷新 CodeAgent 项目和 repository groups

#### Scenario: Invalid browser root path
- **WHEN** 用户输入相对路径、不存在路径或非目录路径
- **THEN** 系统显示后端校验错误
- **AND** 不更新当前 provider root 配置

### Requirement: Browser runtime shows provider data empty states
系统 SHALL 在浏览器模式区分项目目录为空、路径不可访问和扫描失败。空态 MUST 提示用户配置当前 provider 的服务端可访问数据目录。

#### Scenario: Provider projects directory missing
- **WHEN** 当前 provider 的 root 不存在或缺少 `projects` 目录
- **THEN** 项目区域显示说明性空态
- **AND** 空态提示用户去设置当前 provider 的数据 root

#### Scenario: Provider scan fails
- **WHEN** 当前 provider 项目扫描抛出错误
- **THEN** 项目区域显示扫描失败原因
- **AND** UI 提供重试入口

### Requirement: Browser runtime smoke coverage
系统 SHALL 维护浏览器模式 focused/smoke tests，覆盖无 Electron preload 时的首屏可用链路。

#### Scenario: Browser smoke test covers first screen essentials
- **WHEN** 测试环境删除或不提供 `window.electronAPI`
- **THEN** 测试验证 HTTP adapter 被使用
- **AND** 测试验证主题、CLI selector、provider 切换和 root 配置入口可用

