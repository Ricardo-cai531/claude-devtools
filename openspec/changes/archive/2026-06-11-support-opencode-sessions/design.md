## 背景

当前应用通过 `CliProvider` 和 `ProviderRegistry` 抽象 Claude Code 与 CodeAgent 的差异，但这两个 provider 都偏向 JSONL/project-directory 模型。OpenCode 当前会话数据以 SQLite 数据库为主，数据库位于 OpenCode data directory 下，默认数据库名为 `opencode.db`，非稳定 channel 可存在 `opencode-<channel>.db`。在 Windows 上，当前 OpenCode 实际数据目录可位于 `~/.local/share/opencode`，因此自动探测不能只依赖 `%LOCALAPPDATA%/opencode`。OpenCode 也可能保留迁移后的旧 JSON storage，位于 `storage/` 下，包含 session、message、part、session diff 等 JSON 文件。

OpenCode 的 session 表已经包含成本、token、模型、agent、summary、时间戳、父子会话关系等聚合字段。message 和 part 分表保存；part 类型包括 `text`、`reasoning`、`tool`、`subtask`、`agent`、`compaction`、`retry`、`patch`、`snapshot`、`step-start`、`step-finish` 等。

## 目标 / 非目标

**目标：**
- 将 `opencode` 作为内置 provider，支持 Electron 和 browser 模式选择。
- 优先从 OpenCode SQLite 数据库发现和读取会话；当 SQLite 不存在或无可读 session 时，回退读取旧 JSON storage。
- 将 OpenCode session、message、part、todo、统计信息、父子会话/subagent 关系归一化为应用现有的 session viewer 模型。
- 在父会话详情中展示 child session / subagent 活动，让主 agent 信息里能看到 delegated work。
- 在修改 upstream/community 文件时遵守 CAC 边界规则，优先隔离到 `*-cac` 模块或使用 CAC marker。

**非目标：**
- 编辑、删除、分享、重放或修改 OpenCode 会话。
- 为了查看数据而启动 OpenCode server，或依赖 OpenCode SDK runtime API。
- 完整兼容所有 SQLite 之前的历史格式；本次只要求兼容已知迁移后的 JSON storage 结构。
- 改变 Claude Code 或 CodeAgent 的行为，除非是 registry/type 为支持 OpenCode 必须做的扩展。

## 决策

1. **直接只读读取 OpenCode SQLite 数据库。**
   - 原因：OpenCode 当前事实数据源是 SQLite，核心表包括 `session`、`message`、`part`、`todo` 等；session 行已经保存 cost/token 汇总和 `parent_id`。
   - 替代方案：调用 `opencode db` 或 SDK。这样要求用户机器上可执行 OpenCode，并引入进程调用、版本兼容和性能不确定性。

2. **数据库读取放在 provider 专属 adapter 中。**
   - 原因：现有 UI 和统计逻辑消费归一化 session。将 SQLite schema 细节封装在 `OpenCodeProvider` 与 OpenCode parsing helper 中，可以避免通用 renderer 逻辑知道 OpenCode 表结构。
   - 替代方案：为 OpenCode 新建专属页面。这样会重复会话列表、详情和统计逻辑，也削弱 provider parity。

3. **使用 `parent_id` 作为 child session / subagent 的权威关系。**
   - 原因：OpenCode 在 session 表中直接保存父会话 ID，并建立索引。`subtask` / `agent` part 可用于展示名称、prompt、description，但不应作为唯一关系来源。
   - 替代方案：只从 `subtask` 或 `agent` part 推断 subagent。这样只能显示“发起过委派”，不能可靠关联已持久化的子会话日志。

4. **统计同时使用 session 聚合字段和 message/part 明细。**
   - 原因：session 表适合快速汇总 `cost`、token、summary；message/part 明细用于模型使用、工具使用、执行时间和更细粒度归因。
   - 替代方案：全部从 message 重新计算。这样可能遗漏 OpenCode 持久化的 session aggregate 语义，且大数据库上更慢。

5. **当前统计沿用通用聚合流程，但 OpenCode 列表 metadata 使用批量 SQL 查询。**
   - 原因：通用统计服务已经提供项目、模型、工具、趋势和过滤行为。为降低 OpenCode 首屏和统计前置阶段成本，OpenCode adapter 批量查询 message counts、todos 和 child session ids，避免每个 session 重复打开数据库或重读 `session` 表。
   - 后续优化：如需进一步加速大库统计，可增加 OpenCode 专用 SQL 聚合路径，直接汇总 `session` / `message` / `part` 表，减少逐 session parse。

6. **旧 JSON storage 是兼容回退，不是主路径。**
   - 原因：OpenCode migration 代码显示旧路径包括 `storage/session/info`、`storage/session/message`，以及后续的 `storage/session/<projectID>`、`storage/message/<sessionID>`、`storage/part/<messageID>`。这些路径对旧安装有价值，但不应让主读取流程复杂化。
   - 替代方案：完全忽略 JSON。这样旧用户选择 OpenCode 后可能看不到任何会话。

## OpenCode 数据库读取方案

1. **定位数据库文件。**
   - 默认数据目录使用 OpenCode 的 data 目录规则：平台 data 目录下的 `opencode`。
   - 支持 `OPENCODE_DATA_DIR` 或测试环境覆盖 data directory。
   - Windows 自动探测按候选路径选择第一个存在目录，优先 `~/.local/share/opencode`，再考虑 `XDG_DATA_HOME/opencode`、`%LOCALAPPDATA%/opencode`、`%APPDATA%/opencode` 等回退路径。
   - 在 data directory 中按优先级探测 `opencode.db`、`opencode-<channel>.db`，并忽略 `-wal`、`-shm` 辅助文件。

2. **只读连接与 schema 校验。**
   - 连接必须以 readonly 模式打开，避免修改用户 OpenCode 数据。
   - 打开后执行只读/安全配置，例如 `PRAGMA query_only = ON`，并设置合理 `busy_timeout`。
   - 通过 `sqlite_master` 校验核心表是否存在：至少需要 `session`；详情读取需要 `message` 与 `part`；todo 读取需要 `todo`。
   - 缺表时降级为部分能力，而不是让 provider 整体失败。

3. **会话列表查询。**
   - 从 `session` 表读取 `id`、`project_id`、`workspace_id`、`parent_id`、`slug`、`directory`、`path`、`title`、`agent`、`model`、`version`、summary 字段、`cost`、token 字段、`permission`、`revert`、时间字段。
   - 默认按 `time_updated DESC, id DESC` 排序。
   - JSON 列如 `model`、`summary_diffs`、`permission`、`revert` 使用结构化 JSON 解析，解析失败时保留原始错误并跳过该字段。

4. **会话详情查询。**
   - message 查询：按 `session_id = ?` 从 `message` 表读取，并按 `time_created ASC, id ASC` 排序。
   - part 查询：按 `session_id = ?` 从 `part` 表读取，并按 `time_created ASC, id ASC` 排序，再按 `message_id` 归组挂到对应 message。
   - 每条 message 使用行字段补回 `id`、`sessionID`、时间戳，再与 `data` JSON 合并成归一化 message。
   - 每个 part 使用行字段补回 `id`、`sessionID`、`messageID`，再与 `data` JSON 合并成归一化 part。
   - todo 查询：按 `session_id = ?` 从 `todo` 表读取 `content`、`status`、`priority`、`position` 和时间字段。

5. **子会话/subagent 查询。**
   - 对父会话执行 `SELECT ... FROM session WHERE parent_id = ? ORDER BY time_created ASC, id ASC`。
   - 子会话卡片优先显示 child session 的 `title`、`agent`、`model`、`cost`、token 和时间。
   - 父会话 timeline 中的 `subtask` / `agent` part 用于补充 description、prompt、source range、command 等上下文。

6. **统计查询。**
   - OpenCode session 列表 metadata 使用批量 SQL 查询：`message` 表按 `session_id` 聚合 message count，`todo` 表一次性读取并按 session 分组，child session 信息从已加载 session rows 的 `parent_id` 建立集合。
   - 统计页当前复用通用 `SessionStatsService` 聚合：按时间范围筛选 session 后，逐 session 读取 message/part 并计算 message count、tool usage、model usage、token/cost、趋势和 breakdown。
   - session token/cost 来自 OpenCode session 聚合字段映射后的 normalized metrics；工具使用从 `part.data` 的 tool/subtask 信息归一化后计数；模型使用从 assistant message 的 `providerID` / `modelID` 统计。
   - 大数据库场景下，后续可增加 OpenCode 专用 SQL summary endpoint，避免统计页逐 session 解析所有 parts。

7. **错误处理与性能。**
   - 数据库不存在、被锁、缺表、JSON 损坏都应返回 recoverable provider error 或部分结果。
   - 会话列表只读取 session 表；message/part/todo 在用户打开详情或统计需要时再读取。
   - 大数据库查询应支持 limit/offset 或沿用现有扫描分页机制，避免一次性解析所有 parts。

## 风险 / 权衡

- **SQLite 依赖可用性** -> 使用项目现有 runtime/dependency 方式接入 SQLite，读取逻辑隔离在 provider helper 中。
- **OpenCode schema 漂移** -> 防御式解析，容忍未知 message/part 字段，并用 fixture 覆盖当前文档化的 session/message/part 形状。
- **大数据库性能** -> 列表阶段只读 session rows，并批量读取 message count、todos 和 child session metadata；详情阶段再加载 message/part。统计当前仍复用通用逐 session 聚合，后续可增加 OpenCode 专用 SQL 聚合进一步优化。
- **child session 标签不唯一** -> 优先使用 child session 自身 title/agent/model，再用父 timeline 中的 `subtask` / `agent` part 补充。
- **provider registry 回归** -> 增加所有内置 provider 的注册测试，确保 `/api/providers` 返回 Claude Code、CodeAgent 和 OpenCode。

## 迁移计划

1. 增加 OpenCode provider 类型和内置注册。
2. 实现只读 OpenCode SQLite 发现、schema 校验、查询和解析 helper。
3. 实现旧 JSON storage fallback。
4. 将归一化后的 OpenCode 数据接入现有会话列表、详情、统计和 subagent 展示。
5. 增加 SQLite/JSON fixture 和 provider/UI/service 测试。
6. 运行 `pnpm typecheck`、相关测试和 `pnpm audit:cac`。
