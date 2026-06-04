# codeagent-provider Specification

## Purpose
TBD - created by archiving change multi-cli-support. Update Purpose after archive.
## Requirements
### Requirement: CodeAgent projects base path
CodeAgent provider SHALL 返回 `~/.cac/projects` 作为项目存储根路径。基路径由 `src/constants/brand-cac.ts` 中 `BRAND_CAC.CONFIG_DIR = '.cac'` 定义。SHALL 支持通过环境变量覆盖基路径。

注意：CodeAgent 已将所有旧 `CLAUDE_*` 环境变量重命名为 `CODEAGENT*` 前缀（如 `CLAUDE_CONFIG_DIR` → `CODEAGENT3_CONFIG_DIR`，`CLAUDE_CODE_ENTRYPOINT` → `CODEAGENT3_ENTRYPOINT`）。Provider SHALL 仅使用新变量名。

#### Scenario: Default base path
- **WHEN** `CODEAGENT3_CONFIG_DIR` 和 `CODEAGENT_STATE_DIR` 环境变量均未设置
- **THEN** `getProjectsBasePath()` 返回 `<homedir>/.cac/projects`

#### Scenario: Custom config dir via CODEAGENT3_CONFIG_DIR
- **WHEN** `CODEAGENT3_CONFIG_DIR` 环境变量设置为 `/custom/path`
- **THEN** `getProjectsBasePath()` 返回 `/custom/path/projects`

#### Scenario: State dir takes precedence
- **WHEN** 同时设置了 `CODEAGENT_STATE_DIR=/state` 和 `CODEAGENT3_CONFIG_DIR=/config`
- **THEN** 使用 `/state/projects` 作为项目路径（`CODEAGENT_STATE_DIR` 优先级更高）

### Requirement: CodeAgent todos base path
CodeAgent provider SHALL 返回 `<cac-base>/todos` 作为 todo 存储路径。

#### Scenario: Default todos path
- **WHEN** 调用 `getTodosBasePath()`
- **THEN** 返回 `<homedir>/.cac/todos`

### Requirement: CodeAgent subagent file discovery
CodeAgent provider SHALL 支持发现 CodeAgent 的子代理文件结构（基于 `src/utils/sessionStorage.ts` 中 `getAgentTranscriptPath()` 的实现）：
- `{sessionId}/subagents/[<subdir>/]agent-<agent-id>.jsonl` — 子代理 session 文件
- `{sessionId}/subagents/[<subdir>/]agent-<agent-id>.meta.json` — 子代理元数据侧文件
- `{sessionId}/remote-agents/remote-agent-<task-id>.meta.json` — 远程代理元数据

注意：CodeAgent 的子代理文件结构包含可选的 `<subdir>/` 层级（来自 `agentTranscriptSubdirs` map）。

#### Scenario: Discover local subagents
- **WHEN** 扫描包含 `subagents/` 目录的 session
- **THEN** 递归识别所有 `agent-*.jsonl` 和 `agent-*.meta.json` 文件（包括子目录中的）

#### Scenario: Discover remote agents
- **WHEN** 扫描包含 `remote-agents/` 目录的 session
- **THEN** 识别所有 `remote-agent-*.meta.json` 文件

#### Scenario: Discover nested subagent directories
- **WHEN** `subagents/` 目录下包含子目录（如 `subagents/review/agent-*.jsonl`）
- **THEN** 递归扫描子目录，发现嵌套的子代理文件

### Requirement: CodeAgent meta.json parsing
CodeAgent provider SHALL 解析 `agent-<id>.meta.json` 侧文件，提取子代理元数据。类型定义来自 CodeAgent 源码 `AgentMetadata` 和 `RemoteAgentMetadata`：

**本地代理元数据（`AgentMetadata`）：**
- `agentType: string` — 代理类型（如 `codeagent-guide`、`verification`）
- `worktreePath?: string` — 工作树隔离路径
- `description?: string` — 原始任务描述

**远程代理元数据（`RemoteAgentMetadata`）：**
- `taskId: string` — 任务 ID
- `remoteTaskType: string` — CCR 任务类型
- `sessionId: string` — CCR session ID
- `title: string` — 任务标题
- `command: string` — 执行命令
- `spawnedAt: number` — 启动时间戳
- `toolUseId?: string` — 关联的 tool_use ID
- `isLongRunning?: boolean` — 是否长时间运行
- `isUltraplan?: boolean` — 是否为 ultraplan 任务
- `isRemoteReview?: boolean` — 是否为远程审查
- `remoteTaskMetadata?: Record<string, unknown>` — 远程任务扩展元数据（v325 新增）

#### Scenario: Parse local agent metadata
- **WHEN** 读取 `agent-abc123.meta.json` 内容为 `{"agentType":"codeagent-guide","description":"Review code"}`
- **THEN** 返回 `{ agentType: 'codeagent-guide', description: 'Review code' }`

#### Scenario: Parse remote agent metadata
- **WHEN** 读取 `remote-agent-task-456.meta.json` 内容包含 `{"taskId":"task-456","remoteTaskType":"CCR","title":"Fix bug"}`
- **THEN** 提取 `taskId`、`remoteTaskType`、`title`、`command`、`spawnedAt` 等字段

### Requirement: CodeAgent extra entry types
CodeAgent provider SHALL 支持 CodeAgent 特有的 JSONL entry 类型（基于 `src/types/logs.ts` 中 `Entry` 联合类型的实际定义）：

**元数据类（UI 展示）：**
- `custom-title` — 用户设置的 session 标题（`customTitle` 字段）
- `ai-title` — AI 生成的标题建议（`aiTitle` 字段，ephemeral，不持久写入）
- `last-prompt` — 最后用户提示（`lastPrompt` 字段）
- `task-summary` — 周期性任务摘要（`summary` 字段 + `timestamp`）
- `tag` — Session 标签（`tag` 字段）
- `agent-name` / `agent-color` / `agent-setting` — 代理配置
- `pr-link` — GitHub PR 关联（`prNumber`、`prUrl`、`prRepository` 字段）
- `mode` — 运行模式（`mode: 'coordinator' | 'normal'`）
- `worktree-state` — 工作树隔离状态
- `thread-goal` — 当前 InnerCC 目标
- `pending-goal-replacement` — 待定目标替换

**Compaction 类（替代 Claude Code 的 `summary` + `isCompactSummary`）：**
- `marble-origami-commit` — Compaction 提交（`collapseId`、`summaryUuid`、`summary`、`firstArchivedUuid`、`lastArchivedUuid`）
- `marble-origami-snapshot` — Compaction 快照（`staged` 数组、`armed` 布尔值）

**内部处理类：**
- `content-replacement` — 压缩后的内容替换（`replacements` 数组）
- `attribution-snapshot` — 文件归属快照
- `speculation-accept` — 推测性执行接受

这些 entry 类型 SHALL 在解析时被识别，元数据类和 compaction 类不参与 chunk 构建但 SHALL 作为 session 元数据提供给 UI 展示。

#### Scenario: Parse custom-title entry
- **WHEN** JSONL 行包含 `{"type":"custom-title","sessionId":"abc","customTitle":"My Session"}`
- **THEN** 提取 `customTitle` 字段，用于替代默认 session 标题

#### Scenario: Parse pr-link entry
- **WHEN** JSONL 行包含 `{"type":"pr-link","prNumber":123,"prUrl":"https://github.com/owner/repo/pull/123","prRepository":"owner/repo"}`
- **THEN** 提取 PR 信息，供 UI 展示可点击的 PR 链接

#### Scenario: Extra entries do not affect chunks
- **WHEN** session 包含 `tag`、`mode` 等 CodeAgent 特有 entry
- **THEN** ChunkBuilder 忽略这些 entry，不生成额外 chunk

#### Scenario: Unknown entry types are gracefully handled
- **WHEN** JSONL 行包含未知的 entry 类型（如未来新增的类型）
- **THEN** 解析器跳过该行但不报错，不影响其他 entry 的解析

### Requirement: CodeAgent compaction entry recognition
CodeAgent provider SHALL 将 `marble-origami-commit` 和 `marble-origami-snapshot` entry 类型识别为 compaction boundary，等价于 Claude Code 的 `summary` + `isCompactSummary: true`。

`MessageClassifier` 通过 provider 的 `getCompactionEntryTypes()` 方法获取 compaction entry 类型集合，将这些 entry 分类为 `compact` 类别。

#### Scenario: marble-origami-commit creates compact chunk
- **WHEN** JSONL 行包含 `{"type":"marble-origami-commit","collapseId":"1234567890abcdef","summary":"Compacted conversation"}`
- **THEN** 该 entry 被分类为 `compact` 消息类别，生成 CompactChunk

#### Scenario: marble-origami-snapshot treated as metadata
- **WHEN** JSONL 行包含 `{"type":"marble-origami-snapshot","staged":[...],"armed":true}`
- **THEN** 该 entry 被识别但不生成 CompactChunk（仅作为 compaction 状态快照）

### Requirement: CodeAgent shared message tags
CodeAgent 与 Claude Code 共享相同的 XML 消息标签体系。两者都使用 `<local-command-stdout>`、`<local-command-stderr>`、`<local-command-caveat>`、`<system-reminder>` 等标签。CodeAgent provider 的 `getMessageTags()` SHALL 返回与 ClaudeCodeProvider 相同的标签配置。

#### Scenario: Same tags as Claude Code
- **WHEN** 获取 CodeAgent provider 的 messageTags
- **THEN** `localCommandStdout` 为 `'<local-command-stdout>'`，`systemReminder` 为 `'<system-reminder>'`，与 Claude Code provider 完全相同

### Requirement: CodeAgent session path encoding
CodeAgent provider SHALL 使用 `sanitizePath()` 编码项目路径（来自 `src/utils/sessionStoragePortable.ts`）：
- 替换所有非字母数字字符为 `-`
- 超过 200 字符时截断并附加 hash 后缀
- 示例：`/Users/foo/my-project` → `-Users-foo-my-project`

这与 Claude Code 的编码结果在短路径上完全一致，但长路径处理不同。CodeAgent provider SHALL 实现 CodeAgent 的 `sanitizePath()` 编解码方法，并 SHALL 使用该编码解析 CodeAgent 项目目录。

#### Scenario: Short path encoding matches Claude Code
- **WHEN** 编码路径 `/Users/name/project`
- **THEN** 结果为 `-Users-name-project`，与 Claude Code 编码一致

#### Scenario: Long path encoding differs
- **WHEN** 编码超过 200 字符的长路径
- **THEN** CodeAgent 截断并附加 hash 后缀，Claude Code 不做截断

### Requirement: CodeAgent agentId format
CodeAgent 的子代理 ID 格式为 `a<label>-<16-hex>`（如 `aexplore-0123456789abcdef`），与 Claude Code 类似。Provider SHALL 支持从文件名 `agent-<agentId>.jsonl` 中提取 agentId。

#### Scenario: Extract agentId from filename
- **WHEN** 子代理文件名为 `agent-aexplore-0123456789abcdef.jsonl`
- **THEN** 提取 agentId 为 `aexplore-0123456789abcdef`

