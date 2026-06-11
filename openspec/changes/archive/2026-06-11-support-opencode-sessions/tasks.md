## 1. Provider 注册

- [x] 1.1 将 `opencode` 加入 `CliType` union 和 provider metadata 类型。
- [x] 1.2 按现有 provider interface 和 CAC 边界规则实现 `OpenCodeProvider`。
- [x] 1.3 在 Electron 和 browser/standalone 启动路径中注册 OpenCode 内置 provider。
- [x] 1.4 更新 `/api/providers`、IPC provider response 和 provider selector 逻辑，使 OpenCode 可见。

## 2. OpenCode 数据库访问

- [x] 2.1 实现 OpenCode data directory 解析，支持平台默认路径和 override。
- [x] 2.2 实现 `opencode.db` 与 channel-specific database 的只读 SQLite 连接。
- [x] 2.3 连接后执行 schema 校验，识别 `session`、`message`、`part`、`todo` 等表是否可用。
- [x] 2.4 从 `session` 表读取并映射 OpenCode session metadata。
- [x] 2.5 从 `message`、`part`、`todo` 表按需读取选中 session 的详情数据。
- [x] 2.6 实现 SQLite 读取错误、缺表、锁定和 JSON 解析失败的可恢复处理。
- [x] 2.7 实现迁移后 legacy JSON storage fallback，覆盖 `storage/session`、`storage/message`、`storage/part` 和 `storage/session_diff`。

## 3. 会话归一化

- [x] 3.1 将 OpenCode user/assistant messages 归一化到现有 timeline/chunk model。
- [x] 3.2 归一化 `text`、`reasoning`、`tool`、`subtask`、`agent`、`compaction`、`retry`、`patch`、`snapshot`、`step-start`、`step-finish` part。
- [x] 3.3 保留 OpenCode errors、timestamps、cost、token、provider/model、agent 和 summary 字段。
- [x] 3.4 对未知字段、损坏 JSON、缺失可选表和不完整 legacy 文件做防御式处理。

## 4. 统计、性能与 Subagent 展示

- [x] 4.1 使用 session 聚合字段映射 token/cost，并为 OpenCode session/list metadata 批量查询 message count、todo 和 child session 信息。
- [x] 4.2 复用通用统计聚合流程，从归一化 `tool` / `subtask` parts 统计 tool usage，从 assistant message metadata 统计 model usage。
- [x] 4.3 保留 OpenCode summary additions、deletions、changed files 和 diffs 字段，供后续展示或统计扩展使用。
- [x] 4.4 使用 `parent_id` 将 child sessions 关联到 parent session。
- [x] 4.5 在父会话信息中展示 child/subagent sessions，包括 title、agent、model、tokens、cost 和 subtask context。
- [x] 4.6 修复 OpenCode provider 切换后仍显示 Claude 项目/统计文案的问题，确保 Dashboard、统计页、收藏菜单和 AI 消息标题使用 provider-aware 文案。
- [x] 4.7 过滤 OpenCode SQLite experimental warning，避免开发日志噪音掩盖真实错误。

## 5. 测试与验证

- [x] 5.1 增加 provider registry 测试，覆盖 Claude Code、CodeAgent 和 OpenCode。
- [x] 5.2 增加 OpenCode SQLite fixture，覆盖 sessions、messages、parts、todos、session/list metadata 和 child sessions。
- [x] 5.3 增加 legacy JSON fallback fixture。
- [x] 5.4 增加 provider/display/path 测试，覆盖 OpenCode 注册、Windows/XDG data directory、session list、detail 和 subagent display。
- [x] 5.5 运行 `pnpm typecheck`、相关测试和 `pnpm audit:cac`。
