## 为什么

当前应用已经可以查看 Claude Code 和 CodeAgent 的会话数据，但 OpenCode 使用 SQLite 为主的会话存储模型，不能通过现有 provider registry 浏览、统计和分析。支持 OpenCode 后，用户可以在同一个会话查看器里查看 OpenCode 会话日志、成本/token 统计，以及主会话中的 subagent/子会话活动。

## 变更内容

- 新增 OpenCode CLI provider，并把 `opencode` 加入支持的 `CliType`。
- 从 OpenCode 数据目录发现会话数据，优先读取当前 SQLite 数据库，同时在可行时兼容迁移后的旧 JSON storage。
- Windows 自动探测优先兼容 OpenCode 实际使用的 `~/.local/share/opencode`，同时保留 `%LOCALAPPDATA%/opencode` 等回退路径，并支持 `OPENCODE_DATA_DIR` 覆盖。
- 明确 OpenCode SQLite 读取方案：只读打开数据库，识别 `session`、`message`、`part`、`todo` 等表，解析 JSON 字段并归一化为当前应用的会话模型。
- 将 OpenCode session、message、part、todo、成本/token、模型使用、工具使用、代码变更摘要映射到现有会话列表、详情和统计界面。
- 使用 `parent_id` 关系，以及 `subtask` / `agent` part 信息，在主 agent 会话信息中展示 child session / subagent 信息。
- 在 Electron 和 browser 模式的 provider selector、IPC/API 中暴露 OpenCode。
- Renderer provider 切换后按当前视图重新加载 OpenCode 项目/仓库分组，并在 Dashboard、统计页、收藏菜单和 AI 消息标题中显示 OpenCode 文案。

## 能力范围

### 新增能力
- `opencode-provider`：定义 OpenCode 会话发现、SQLite 数据读取、消息/part 解析、统计提取，以及父子会话/subagent 展示。

### 修改能力
- `cli-provider-registry`：把 `opencode` 纳入 provider registry 契约、内置注册、HTTP provider 列表和 provider-aware path handling。

## 影响范围

- 主进程 provider registry、provider 类型定义，以及 HTTP/Electron provider API。
- 当前默认假设 JSONL 项目目录的 session scanning/parsing 服务。
- 使用 provider-normalized session 的 renderer 会话列表、详情和统计界面。
- OpenCode 数据库读取模块、SQLite/JSON fixture、Windows/XDG 路径探测测试，以及 provider 注册、统计和 subagent 展示相关测试。
