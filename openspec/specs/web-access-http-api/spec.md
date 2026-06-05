# web-access-http-api Specification

## Purpose
Define the browser-access HTTP API surface required for non-Electron renderer startup, provider switching, and data loading.

## Requirements
### Requirement: 浏览器模式 HTTP API 完整入口
系统 SHALL 在浏览器端口访问模式下通过 HTTP API 提供 renderer 启动、导航和数据加载所需的基础入口。

#### Scenario: 浏览器端获取应用版本
- **WHEN** renderer 在没有 `window.electronAPI` 的浏览器环境中调用应用版本 API
- **THEN** 系统通过 HTTP 返回应用版本或安全默认版本

#### Scenario: 浏览器端连接事件流
- **WHEN** renderer 在浏览器模式初始化 HTTP client
- **THEN** 系统通过 `/api/events` 建立 SSE 连接
- **THEN** SSE 失败不得阻止基础项目列表和配置 API 请求

### Requirement: 浏览器模式 provider HTTP API
系统 SHALL 通过 HTTP API 暴露所有已注册 CLI provider，并支持清理 provider 相关缓存。

#### Scenario: 获取 provider 列表
- **WHEN** 浏览器模式 renderer 请求 CLI provider 列表
- **THEN** 系统通过 `/api/providers` 返回所有已注册 provider 的 id 和 displayName
- **THEN** 响应至少包含 `claude-code` 和 `codeagent`

#### Scenario: 清理 provider 缓存
- **WHEN** 浏览器模式 renderer 在切换 CLI provider 后请求清理缓存
- **THEN** 系统通过 HTTP 执行与 Electron IPC 等价的 provider 缓存清理
- **THEN** 后续数据请求不复用切换前 provider 的项目、搜索或 session 缓存

#### Scenario: Provider selector uses HTTP fallback
- **WHEN** renderer 运行在没有 `window.electronAPI` 的浏览器环境
- **THEN** CLI provider selector 通过统一 `api` adapter 获取 providers
- **THEN** 它不得直接调用 `window.electronAPI.getProviders`

#### Scenario: Provider switch clears caches through HTTP fallback
- **WHEN** renderer 运行在浏览器环境并切换 CLI provider
- **THEN** provider 切换逻辑通过统一 `api` adapter 清理缓存
- **THEN** 它不得直接调用 `window.electronAPI.clearProviderCaches`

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

### Requirement: 浏览器模式错误态
系统 SHALL 在浏览器模式下将 HTTP API 缺失、路径不可访问和扫描失败显示为可恢复错误或空态。

#### Scenario: Provider API 缺失
- **WHEN** `/api/providers` 请求失败
- **THEN** 系统显示 provider 加载错误
- **THEN** 用户仍可重试或继续查看已缓存/默认 provider 的可用内容

#### Scenario: Provider 数据目录缺失
- **WHEN** 当前 provider 的项目目录不存在或不可访问
- **THEN** 系统显示说明性空态
- **THEN** 空态提示用户在 Web 模式下配置服务端可访问的数据目录
