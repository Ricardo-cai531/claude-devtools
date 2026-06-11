# opencode-provider Specification

## Purpose
定义 OpenCode provider 的数据目录发现、SQLite/legacy 会话读取、消息归一化、统计输入和 child session/subagent 展示能力。

## Requirements
### Requirement: OpenCode provider 基础路径
系统 SHALL 提供 `OpenCodeProvider`，其 `id` 为 `'opencode'`，`displayName` 为 `'OpenCode'`。Provider SHALL 从 OpenCode data directory 发现数据，默认遵循 OpenCode 的平台 data directory 规则，并支持 `OPENCODE_DATA_DIR`、测试或用户配置显式覆盖该目录。

#### Scenario: 默认数据目录
- **WHEN** 未配置 OpenCode data path override
- **THEN** provider 解析当前平台默认 OpenCode data directory
- **AND** provider 在该目录中查找 `opencode.db` 和 channel-specific `opencode-<channel>.db`

#### Scenario: Windows XDG 数据目录优先
- **WHEN** Windows 用户存在 `~/.local/share/opencode`
- **THEN** provider 优先使用该目录作为 OpenCode data directory
- **AND** 如果该目录不存在，provider 回退检查 `XDG_DATA_HOME`、`LOCALAPPDATA`、`APPDATA` 等候选路径

#### Scenario: 自定义数据目录
- **WHEN** 配置了 OpenCode data path override
- **THEN** provider 扫描 override 目录而不是平台默认目录

### Requirement: OpenCode 数据库只读访问
系统 SHALL 以只读方式访问 OpenCode SQLite 数据库。Provider MUST 不修改用户数据库文件，MUST 忽略 `-wal`、`-shm` 辅助文件作为主数据库候选，并 MUST 在连接后启用只读/安全查询配置。

#### Scenario: 只读打开数据库
- **WHEN** provider 打开 OpenCode SQLite 数据库
- **THEN** 数据库连接使用 readonly 模式
- **AND** provider 设置 `PRAGMA query_only = ON` 或等价保护

#### Scenario: 数据库被占用
- **WHEN** OpenCode 正在写入数据库导致短暂锁定
- **THEN** provider 使用合理 busy timeout 或返回可恢复错误
- **AND** 应用不影响其他 provider 加载

### Requirement: OpenCode SQLite schema 校验
系统 SHALL 在读取 OpenCode 数据前校验 SQLite schema。Provider MUST 至少校验 `session` 表存在；读取详情时 MUST 校验 `message` 和 `part` 表；读取 todo 时 MUST 校验 `todo` 表。缺少可选表时 SHALL 降级为部分结果。

#### Scenario: session 表存在
- **WHEN** 数据库包含 `session` 表
- **THEN** provider 可以读取会话列表

#### Scenario: message 表缺失
- **WHEN** 数据库包含 `session` 表但缺少 `message` 表
- **THEN** provider 仍列出 session
- **AND** 详情中显示 message 数据不可用的可恢复状态

### Requirement: OpenCode SQLite session discovery
系统 SHALL 从 OpenCode 当前 SQLite session 数据读取会话。Provider MUST 从 `session` 表映射 `id`、`project_id`、`workspace_id`、`parent_id`、`slug`、`directory`、`path`、`title`、`agent`、`model`、`version`、summary 字段、cost、token 字段、permission、revert 和时间戳到 provider-normalized session metadata。

#### Scenario: session row 转换为归一化 session
- **WHEN** OpenCode 数据库包含一条 `session` row
- **THEN** viewer 展示该会话的 title、directory、timestamps、agent、model、cost、token totals 和 summary metrics

#### Scenario: 归档会话保留时间
- **WHEN** session row 包含 `time_archived`
- **THEN** 归一化 session 保留 archived timestamp，供过滤或展示使用

#### Scenario: JSON 字段解析失败
- **WHEN** `model`、`summary_diffs`、`permission` 或 `revert` JSON 字段解析失败
- **THEN** provider 跳过损坏字段并保留会话基础信息

### Requirement: OpenCode message 和 part 解析
系统 SHALL 为选中的 OpenCode 会话从 `message` 表加载消息，并从 `part` 表加载 part。Provider MUST 使用 row id、session id、timestamps、JSON `data` 重建 message；MUST 使用 `message_id` 将 part 按顺序挂到对应 message。Provider MUST 保留 `text`、`reasoning`、`tool`、`subtask`、`agent`、`compaction`、`retry`、`patch`、`snapshot`、`step-start`、`step-finish` 等已知 part 类型。

#### Scenario: assistant message 包含 tool parts
- **WHEN** 选中会话包含 assistant message 和 `tool` parts
- **THEN** 会话详情按时间顺序展示 assistant response 和关联工具执行

#### Scenario: part 未知字段可容忍
- **WHEN** part JSON 对象包含 viewer 未知字段
- **THEN** parser 保留已知字段，并且不会让整个 session 加载失败

#### Scenario: part 归组到 message
- **WHEN** `part` 表中多条记录拥有相同 `message_id`
- **THEN** provider 将这些 part 按顺序挂载到同一条 message

### Requirement: OpenCode legacy JSON storage fallback
系统 SHALL 在 SQLite 数据库不可用或不包含可读 session 时，兼容 OpenCode 迁移后的旧 JSON storage。Provider SHALL 扫描 `storage/` 下已知路径，包括 session JSON、message JSON、part JSON 和 session diff JSON 文件。

#### Scenario: 发现 legacy session JSON
- **WHEN** OpenCode data directory 中存在 legacy session JSON 文件但没有可读 SQLite session
- **THEN** provider 使用 JSON metadata 列出这些 session

#### Scenario: 拼接 legacy messages 和 parts
- **WHEN** legacy message 和 part JSON 文件存在于某个 session
- **THEN** provider 从这些文件重建该 session 的 message timeline

### Requirement: OpenCode 统计
系统 SHALL 使用 session 聚合字段和 message/part 明细提供 OpenCode 会话统计。统计 MUST 包含 total sessions、total messages、total cost、input/output/reasoning/cache tokens、tool usage、model usage、date range 和趋势 breakdown。Provider SHALL 批量读取 session list metadata，避免每个 session 重复打开数据库或重复扫描 `session` 表。

#### Scenario: session 聚合 token 被计入
- **WHEN** OpenCode session 包含持久化 token columns
- **THEN** 统计视图展示 input、output、reasoning、cache read 和 cache write totals

#### Scenario: tool usage 从 parts 计数
- **WHEN** OpenCode messages 包含 `tool` parts
- **THEN** 统计视图按 tool name 计数

#### Scenario: model usage 从 assistant messages 计数
- **WHEN** OpenCode assistant messages 包含 provider 和 model 标识
- **THEN** 统计视图按 `providerID/modelID` 分组展示 usage

#### Scenario: session list metadata 批量读取
- **WHEN** OpenCode provider 列出某个项目下的 sessions
- **THEN** provider 一次性聚合 message counts、todos 和 child session ids
- **AND** provider 不为每个 session 单独重读整个 `session` 表

### Requirement: OpenCode provider-aware UI 文案
系统 SHALL 在 OpenCode provider 被选中时展示 OpenCode 文案，而不是回退到 Claude Code 文案。Renderer SHALL 在 provider 切换后重新加载当前视图所需的项目或仓库分组数据。

#### Scenario: OpenCode 空项目状态
- **WHEN** 用户切换到 OpenCode provider 且没有可显示项目
- **THEN** Dashboard 空状态显示 OpenCode 项目提示和 OpenCode data directory hint
- **AND** 不显示 Claude project/root 文案

#### Scenario: OpenCode 统计标题
- **WHEN** 用户在 OpenCode provider 下打开统计页
- **THEN** 统计页展示 OpenCode session usage 文案

### Requirement: OpenCode subagent 和 child session 展示
系统 SHALL 在父会话信息中展示 OpenCode child sessions 和 subagent activity。Provider MUST 使用 `session.parent_id` 作为权威父子关系，并 SHALL 在可用时使用 child session title、agent、model、tokens、cost，以及相关 `subtask` 或 `agent` part 补充展示信息。

#### Scenario: child sessions 出现在父会话详情
- **WHEN** 某个 session 存在 `parent_id` 等于父 session id 的 OpenCode child sessions
- **THEN** 父会话详情将这些 child sessions 展示为 subagent activity

#### Scenario: subtask part 补充 child 展示
- **WHEN** 父 timeline 包含可与 child session 关联的 `subtask` part
- **THEN** child/subagent 展示包含可用的 subtask description 或 prompt

### Requirement: OpenCode todos
系统 SHALL 从 `todo` 表或 legacy todo-compatible data 加载 OpenCode todos，并将其挂到对应归一化 session。

#### Scenario: todo rows 出现在 session detail
- **WHEN** OpenCode 数据库包含某个 session 的 todo rows
- **THEN** session detail 展示 todo content、status、priority、position 和 timestamps

### Requirement: OpenCode parser 韧性
系统 SHALL 优雅处理 OpenCode 数据库缺失、可选表缺失、JSON payload 损坏和 legacy 文件不完整。Provider errors MUST 是可恢复的，并且 MUST NOT 阻止其他 providers 加载。

#### Scenario: OpenCode 数据库不存在
- **WHEN** 选择 OpenCode provider 但没有数据库或 legacy storage
- **THEN** 应用展示 OpenCode sessions 的空状态或可恢复错误

#### Scenario: message JSON 损坏
- **WHEN** 某条 message row 或 part row 包含损坏 JSON data
- **THEN** provider 跳过或标记该 item 无效，并继续加载 session 其余部分
