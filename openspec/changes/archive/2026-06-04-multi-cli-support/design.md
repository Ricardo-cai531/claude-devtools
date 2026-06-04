## Context

claude-devtools 是一个 Electron + React 应用，用于可视化 Claude Code CLI 的 session 执行过程。当前架构中，所有 session 发现、解析、分类逻辑都硬编码了 Claude Code 的特有约定：

- **路径**：`~/.claude/projects/`、`~/.claude/todos/`
- **消息标签**：`<local-command-stdout>`、`<system-reminder>` 等
- **Entry 类型**：`user`、`assistant`、`system`、`summary`
- **子代理检测**：`isSidechain`、`isMeta`、`agentId` 字段
- **路径编码**：`/Users/name/project` → `-Users-name-project`

CodeAgent CLI 使用几乎相同的 JSONL 格式（同源 Anthropic API），但存在以下差异（基于对两个代码仓的实际源码分析）：

| 维度 | Claude Code | CodeAgent |
|------|------------|-----------|
| 基路径 | `~/.claude/` | `~/.cac/`（可通过 `CODEAGENT3_CONFIG_DIR` / `CODEAGENT_STATE_DIR` 覆盖，旧 `CLAUDE_*` 变量已全部重命名） |
| Entry 类型 | `user`, `assistant`, `system`, `summary`, `file-history-snapshot`, `queue-operation` | 相同 + 额外 20+ 类型（见下方） |
| 消息标签 | `<local-command-stdout>`, `<local-command-caveat>`, `<system-reminder>` | **完全相同** — 两者共用相同的 XML 标签体系 |
| Compaction | `summary` + `isCompactSummary: true`，compact 前缀 `acompact` | `marble-origami-commit` / `marble-origami-snapshot` entry 类型 |
| 子代理元数据 | JSONL 内 `agentId` 字段 | JSONL 内 `agentId` **+** `agent-<id>.meta.json` 侧文件 + `remote-agent-<id>.meta.json` |
| 路径编码 | `/Users/name/project` → `-Users-name-project`（lossy for dashes） | `sanitizePath()`: 替换非字母数字为 `-`，长路径截断+hash |
| 额外元数据 | 无 | 20+ entry 类型（见 D5 决策） |
| Content Blocks | `text`, `thinking`, `tool_use`, `tool_result`, `image` | **完全相同** + `redacted_thinking` |

关键约束：两者共享相同的底层 Anthropic API 消息格式和 XML 标签体系，这意味着核心解析逻辑和消息分类逻辑大部分可复用。主要差异集中在：(1) 存储路径 (2) compaction 机制 (3) 额外元数据 entry 类型。

## Goals / Non-Goals

**Goals:**
- 用户可在 UI 中选择 CLI 工具（Claude Code / CodeAgent），查看对应 session
- 抽象出 `CliProvider` 接口，封装 CLI 差异
- CodeAgent provider 完整支持：路径发现、session 解析、消息分类、子代理追踪
- 向后兼容：Claude Code 作为默认 provider，不影响现有功能
- 可扩展：未来添加新 CLI provider 只需实现接口

**Non-Goals:**
- 不支持实时运行中的 CLI session 流式展示（仅展示已有文件）
- 不修改 CodeAgent CLI 本身的任何代码
- 不做统一数据格式转换层（各 provider 保持原生格式解析）
- 不支持 SQLite 模式的 CodeAgent server session（仅支持 JSONL 文件模式）
- 不合并来自不同 CLI 的 session 数据

## Decisions

### D1: Provider 抽象层设计 — 接口 + 配置对象

**选择**：定义 `CliProvider` 接口，每个 CLI 工具实现该接口并注册到 `ProviderRegistry`。

**替代方案**：
- A) 配置驱动：用 JSON/YAML 配置描述差异（路径、标签映射等）→ 灵活性有限，无法处理逻辑差异
- B) 继承体系：基类 `BaseCliProvider` + 子类 → TypeScript 更偏好组合，且测试更困难

**理由**：接口 + 注册表模式符合 TypeScript 习惯，便于依赖注入和单元测试。配置对象可处理简单差异（路径、标签），接口方法可处理复杂差异（分类逻辑、子代理解析）。

```typescript
interface CliProvider {
  readonly id: CliType;           // 'claude-code' | 'codeagent'
  readonly displayName: string;   // 'Claude Code' | 'CodeAgent'
  
  // 路径发现
  getProjectsBasePath(): string;
  getTodosBasePath(): string;
  getSubagentDirPattern(): string;
  
  // 消息处理
  getMessageTags(): MessageTagConfig;
  getEntryTypeMapping(): EntryTypeMapping;
  
  // 分类逻辑（可选覆盖）
  classifyMessage?(msg: ParsedMessage): MessageCategory;
  
  // 子代理解析（可选覆盖）
  parseSubagentMetadata?(filePath: string): Promise<SubagentMetadata>;
}
```

### D2: Provider 选择存储 — Zustand slice + IPC 透传

**选择**：在 renderer 端用 Zustand slice 存储当前选中的 `CliType`，所有 IPC 调用透传该值到 main 进程。

**替代方案**：
- A) Main 进程全局状态 → renderer 无法感知切换
- B) URL 路由参数 → 不适合 Electron 桌面应用

**理由**：Zustand 已是本项目的状态管理方案，新增 slice 自然融入。IPC 透传简单直接，main 进程无需维护跨窗口状态。

### D3: 路径发现 — 每个 provider 独立扫描

**选择**：每个 provider 独立扫描其基路径，项目列表按 provider 分组展示。

**替代方案**：
- A) 合并所有 provider 的项目到一个列表 → 混淆来源，难以区分
- B) 标签页隔离 → 过度设计，目前只有 2 个 provider

**理由**：分组展示清晰直观，用户知道自己在看哪个 CLI 的 session。未来 provider 增多时可改为标签页。

### D4: 消息分类 — 共用标签 + Compaction 差异化

**选择**：消息标签完全共用（两者使用相同的 `<local-command-stdout>` 等 XML 标签），分类逻辑无需差异化。唯一需要差异化的是 compaction 识别：
- Claude Code：`type: 'summary'` + `isCompactSummary: true`
- CodeAgent：`type: 'marble-origami-commit'` / `type: 'marble-origami-snapshot'`

Provider 通过 `getCompactionEntryTypes()` 方法返回 compaction 相关的 entry 类型集合，`MessageClassifier` 使用该集合识别 compact boundary。

**理由**：深入分析两个代码仓后确认，两者的消息结构、XML 标签、content block 类型完全相同（同源 Anthropic API），分类逻辑可 100% 复用。差异仅在 compaction 机制的 entry 类型名不同。

### D5: CodeAgent 额外 Entry 类型处理 — 扩展类型系统 + 元数据提取

**选择**：扩展 `JsonlEntryType` 联合类型，加入 CodeAgent 特有类型，在解析时按 provider 过滤/处理。

CodeAgent 的额外 entry 类型（基于 `src/types/logs.ts` 实际源码）：

| Entry Type | 用途 | UI 展示 |
|-----------|------|---------|
| `custom-title` | 用户设置的 session 标题 | 替代默认标题 |
| `ai-title` | AI 生成的标题 | 标题建议 |
| `last-prompt` | 最后用户提示 | 预览文本 |
| `task-summary` | 周期性任务摘要 | 活动概览 |
| `tag` | Session 标签 | 标签展示 |
| `agent-name/color/setting` | 代理配置 | 代理信息（`RemoteAgentMetadata` 含新增 `remoteTaskMetadata?: Record<string, unknown>` 扩展字段） |
| `pr-link` | GitHub PR 关联 | 可点击链接 |
| `mode` | 运行模式（coordinator/normal） | 模式标签 |
| `worktree-state` | 工作树状态 | 工作树信息 |
| `thread-goal` | 当前 InnerCC 目标 | 目标展示 |
| `content-replacement` | 压缩后内容替换 | 内部处理 |
| `attribution-snapshot` | 文件归属快照 | 内部处理 |
| `speculation-accept` | 推测性执行接受 | 内部处理 |
| `pending-goal-replacement` | 待定目标替换 | 内部处理 |
| `context-collapse-commit` | 同 `marble-origami-commit` | Compact 边界 |
| `context-collapse-snapshot` | 同 `marble-origami-snapshot` | Compact 快照 |

**理由**：这些额外 entry 类型包含有用的元数据（如 PR 关联、自定义标题），可在 UI 中展示。不丢弃，但也不影响核心 chunk 构建逻辑。其中 `marble-origami-*` 类型用于替代 Claude Code 的 `summary` + `isCompactSummary` compaction 机制。

## Risks / Trade-offs

- **[路径编码差异]** → 两者都使用 dash 分隔编码，但 CodeAgent 的 `sanitizePath()` 对长路径有截断+hash 处理（200 字符上限），Claude Code 无此逻辑 → Provider 接口提供路径编解码方法，各自实现
- **[Compaction 机制差异大]** → CodeAgent 使用完全不同的 entry 类型（`marble-origami-commit/snapshot`）替代 Claude Code 的 `summary` + `isCompactSummary` → 需要为 `MessageClassifier` 和 `ChunkBuilder` 新增 compaction 识别策略
- **[性能影响]** → 多 provider 扫描可能增加启动时间 → 惰性扫描：只在用户切换到对应 provider 时才扫描
- **[测试覆盖]** → 新增 provider 需要真实的 JSONL 样本数据 → 使用 CodeAgent 仓库中的类型定义构建合成测试数据
- **[CodeAgent entry 类型持续演进]** → CodeAgent 有 20+ 额外 entry 类型，可能继续增长 → 解析器对未知 entry 类型做宽容处理（skip 但不报错）
- **[未来 CLI 格式差异大]** → 如果接入格式完全不同的 CLI（如 OpenAI Codex），当前抽象可能不够 → 届时再重构，当前按 YAGNI 原则只处理同源 CLI
