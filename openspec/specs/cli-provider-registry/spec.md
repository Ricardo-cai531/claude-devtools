# cli-provider-registry Specification

## Purpose
TBD - created by archiving change multi-cli-support. Update Purpose after archive.
## Requirements
### Requirement: CliType union type
系统 SHALL 定义 `CliType` 联合类型，包含所有支持的 CLI 工具标识符。初始值为 `'claude-code' | 'codeagent'`。

#### Scenario: Type safety for CLI identifiers
- **WHEN** 开发者使用 `CliType` 类型
- **THEN** TypeScript 编译器只允许 `'claude-code'` 或 `'codeagent'` 作为合法值

### Requirement: CliProvider interface
系统 SHALL 定义 `CliProvider` 接口，封装 CLI 工具的路径发现、消息处理、分类逻辑等差异。接口 MUST 包含以下方法：
- `id: CliType` — 唯一标识
- `displayName: string` — 用于 UI 展示的名称
- `getProjectsBasePath(): string` — 返回项目存储根路径
- `getTodosBasePath(): string` — 返回 todo 存储根路径
- `getSubagentDirPattern(): string` — 返回子代理文件匹配模式
- `getMessageTags(): MessageTagConfig` — 返回消息标签配置
- `getEntryTypeMapping(): EntryTypeMapping` — 返回 entry 类型映射

接口 MUST 包含以下 compaction 相关方法：
- `getCompactionEntryTypes(): Set<string>` — 返回 compaction 相关的 entry 类型集合

接口 MAY 包含可选覆盖方法：
- `classifyMessage?(msg): MessageCategory` — 自定义消息分类
- `parseSubagentMetadata?(filePath): Promise<SubagentMetadata>` — 自定义子代理解析
- `encodePath?(absolutePath: string): string` — 自定义路径编码
- `decodePath?(encodedPath: string): string` — 自定义路径解码

#### Scenario: Claude Code provider implements interface
- **WHEN** `ClaudeCodeProvider` 实例化
- **THEN** 它返回 `id: 'claude-code'`，`displayName: 'Claude Code'`，`getProjectsBasePath()` 返回 `~/.claude/projects`

#### Scenario: CodeAgent provider implements interface
- **WHEN** `CodeAgentProvider` 实例化
- **THEN** 它返回 `id: 'codeagent'`，`displayName: 'CodeAgent'`，`getProjectsBasePath()` 返回 `~/.cac/projects`

#### Scenario: Claude Code compaction entry types
- **WHEN** 调用 Claude Code provider 的 `getCompactionEntryTypes()`
- **THEN** 返回包含 `'summary'` 的集合

#### Scenario: CodeAgent compaction entry types
- **WHEN** 调用 CodeAgent provider 的 `getCompactionEntryTypes()`
- **THEN** 返回包含 `'marble-origami-commit'` 和 `'marble-origami-snapshot'` 的集合

### Requirement: ProviderRegistry singleton
系统 SHALL 提供 `ProviderRegistry` 单例，管理所有已注册的 `CliProvider` 实例。Registry MUST 支持以下操作：
- `register(provider: CliProvider): void` — 注册 provider
- `get(id: CliType): CliProvider` — 按 ID 获取 provider
- `getAll(): CliProvider[]` — 获取所有已注册 provider
- `getDefault(): CliProvider` — 获取默认 provider（claude-code）

#### Scenario: Get registered provider by ID
- **WHEN** 调用 `registry.get('codeagent')`
- **THEN** 返回已注册的 CodeAgent provider 实例

#### Scenario: Get unregistered provider throws
- **WHEN** 调用 `registry.get('unknown-cli')` 且该 ID 未注册
- **THEN** 抛出描述性错误

#### Scenario: Default provider is claude-code
- **WHEN** 调用 `registry.getDefault()`
- **THEN** 返回 `id: 'claude-code'` 的 provider

### Requirement: Auto-registration of built-in providers
系统 SHALL 在应用启动时自动注册所有内置 provider（ClaudeCodeProvider、CodeAgentProvider），无需手动配置。

#### Scenario: Application starts with providers registered
- **WHEN** 应用主进程初始化完成
- **THEN** `ProviderRegistry` 中已包含 `'claude-code'` 和 `'codeagent'` 两个 provider

### Requirement: Provider-aware path decoding
系统 SHALL 通过 provider 接口提供路径编解码方法，替代硬编码的 `~/.claude` 路径逻辑。`pathDecoder` 模块 MUST 接受 `CliType` 参数，根据对应 provider 的基路径进行编解码。

#### Scenario: Decode Claude Code project path
- **WHEN** 调用路径解码，cliType 为 `'claude-code'`
- **THEN** 使用 `~/.claude/projects` 作为基路径

#### Scenario: Decode CodeAgent project path
- **WHEN** 调用路径解码，cliType 为 `'codeagent'`
- **THEN** 使用 `~/.cac/projects` 作为基路径

### Requirement: MessageTagConfig type
系统 SHALL 定义 `MessageTagConfig` 类型，描述 CLI 工具使用的消息标签模式。MUST 包含：
- `localCommandStdout: string` — 命令输出开始标签
- `localCommandStderr: string` — 命令错误输出开始标签
- `localCommandCaveat: string` — 命令附带说明标签
- `systemReminder: string` — 系统提醒标签

#### Scenario: Claude Code message tags
- **WHEN** 获取 Claude Code provider 的 messageTags
- **THEN** `localCommandStdout` 为 `'<local-command-stdout>'`，`systemReminder` 为 `'<system-reminder>'`

#### Scenario: CodeAgent message tags
- **WHEN** 获取 CodeAgent provider 的 messageTags
- **THEN** 返回与 Claude Code 完全相同的标签配置（两者共用相同的 XML 标签体系，已通过源码分析确认）

