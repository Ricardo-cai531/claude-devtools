# web-folder-configuration Specification

## Purpose
Define browser-mode manual provider root path configuration and backend validation.

## Requirements
### Requirement: Web 模式手动路径配置
系统 SHALL 在浏览器模式下提供手动输入本地服务端路径的配置方式，用于替代 Electron 原生文件夹选择器。

#### Scenario: 显示手动路径输入
- **WHEN** 用户在浏览器模式打开需要选择文件夹的设置项
- **THEN** 系统显示路径输入、校验和保存控件
- **THEN** 系统不展示会调用 Electron native dialog 的文件夹选择按钮

#### Scenario: Electron 模式保留原生选择
- **WHEN** 用户在 Electron 桌面模式打开同一设置项
- **THEN** 系统继续使用原生文件夹选择器
- **THEN** 不要求用户手动输入路径

### Requirement: Web 路径后端校验
系统 SHALL 在保存 Web 模式路径前由 HTTP 后端校验路径存在性、目录类型和 provider root 识别信息。

#### Scenario: 校验有效 provider root
- **WHEN** 用户输入一个存在且包含 provider session 数据的目录
- **THEN** 后端返回路径存在、是目录以及可识别的 root 信息
- **THEN** UI 允许用户保存该路径

#### Scenario: 拒绝无效路径
- **WHEN** 用户输入不存在、不是目录或服务端不可访问的路径
- **THEN** 后端返回失败原因
- **THEN** UI 阻止保存并显示该原因

#### Scenario: 路径属于服务端机器
- **WHEN** 用户在浏览器模式查看路径配置提示
- **THEN** 系统说明该路径必须是运行 HTTP 服务的机器上的路径

### Requirement: Web 模式保存 provider root
系统 SHALL 允许浏览器模式用户通过 HTTP API 保存 Claude Code 或 CodeAgent 的数据 root 配置。

#### Scenario: 保存 Claude Code root
- **WHEN** 用户在浏览器模式保存 Claude Code root 路径
- **THEN** 系统更新配置中的 Claude Code 数据 root
- **THEN** 后续 `claude-code` 项目扫描使用该路径

#### Scenario: 保存 CodeAgent root
- **WHEN** 用户在浏览器模式保存 CodeAgent root 路径
- **THEN** 系统更新配置中的 CodeAgent 数据 root 或等价 provider root 配置
- **THEN** 后续 `codeagent` 项目扫描使用该路径

#### Scenario: 保存后刷新数据
- **WHEN** 用户成功保存当前 provider 的数据 root
- **THEN** 系统清理 provider 相关缓存
- **THEN** UI 重新加载当前 provider 的项目和 repository groups

