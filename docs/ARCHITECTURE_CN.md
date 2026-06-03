# claude-devtools 项目架构分析

## 项目概述

**claude-devtools** 是一个 Electron 桌面应用程序，用于可视化 Claude Code 的会话执行过程。它读取 Claude Code 在本地保存的会话日志和转录文件（位于 `~/.claude/` 目录），并重构展示所有细节。

### 解决的问题

自 Claude Code v2.1.20 版本起，Claude Code 开始隐藏其操作细节：
- 工具调用仅显示简要摘要（如 `Read 3 files`），不显示具体路径和内容
- 思考步骤（chain-of-thought）完全不可见
- 子代理活动只显示最终结果
- 上下文窗口使用情况只有一个简单的进度条

**claude-devtools** 通过读取本地日志文件，恢复所有被隐藏的详细信息。

### 核心特性

| 功能 | 描述 |
|------|------|
| **上下文重构** | 按轮次显示 token 消耗，分为 7 个类别（CLAUDE.md、技能、@提及文件、工具I/O、思考、团队协调、用户文本） |
| **工具调用检查器** | 展示每个工具调用的详细信息，包括语法高亮的文件内容、内联 diff 等 |
| **子代理树** | 显示嵌套代理的执行树，包含工具追踪、token 指标、持续时间和成本 |
| **项目记忆查看器** | 渲染 `~/.claude/projects/<project>/memory/` 中的 MEMORY.md 和各层文件 |
| **SSH 远程会话** | 通过 SSH 检查远程机器上的会话 |
| **压缩可视化** | 显示上下文何时达到限制并被压缩 |
| **通知触发器** | 针对特定事件（如 .env 访问、工具错误、高 token 使用）发送系统通知 |

---

## 技术栈

| 类别 | 技术 |
|------|------|
| **桌面框架** | Electron 28.x / 40.x |
| **前端框架** | React 18.x |
| **编程语言** | TypeScript 5.x |
| **样式方案** | Tailwind CSS 3.x |
| **状态管理** | Zustand 4.x（slices 模式） |
| **虚拟滚动** | @tanstack/react-virtual |
| **构建工具** | electron-vite, Vite 6.x |
| **测试框架** | Vitest + happy-dom |
| **包管理器** | pnpm 10.x |

---

## 系统架构

### 三进程架构

Electron 应用采用标准的三进程架构：

```
┌─────────────────────────────────────────────────────────────────┐
│                        Main Process (Node.js)                    │
│  - 文件系统访问                                                    │
│  - IPC 处理                                                       │
│  - 应用生命周期管理                                                  │
│  - 服务层（解析、分析、发现）                                        │
└───────────────────────────────┬─────────────────────────────────┘
                                │ IPC (contextBridge)
┌───────────────────────────────┴─────────────────────────────────┐
│                       Preload Process                            │
│  - 安全桥接                                                       │
│  - contextBridge API 暴露                                         │
│  - IPC 通道常量定义                                                │
└───────────────────────────────┬─────────────────────────────────┘
                                │
┌───────────────────────────────┴─────────────────────────────────┐
│                     Renderer Process (Chromium)                  │
│  - React 应用                                                     │
│  - Zustand 状态管理                                                │
│  - UI 组件                                                        │
│  - 用户交互                                                        │
└─────────────────────────────────────────────────────────────────┘
```

### 目录结构

```
src/
├── main/                    # 主进程 (Node.js)
│   ├── index.ts            # 应用入口，生命周期管理
│   ├── ipc/                # IPC 处理器（按域组织）
│   │   ├── handlers.ts     # 处理器注册
│   │   ├── sessions.ts     # 会话操作
│   │   ├── projects.ts     # 项目列表
│   │   ├── search.ts       # 搜索功能
│   │   └── ...
│   ├── services/           # 业务逻辑（按域组织）
│   │   ├── analysis/       # Chunk 构建、语义步骤、工具执行
│   │   ├── discovery/      # 项目/会话扫描、子代理解析
│   │   ├── parsing/        # JSONL 解析、消息分类
│   │   ├── error/          # 错误检测、触发器检查
│   │   └── infrastructure/ # 缓存、文件监控、配置、通知
│   ├── types/              # 类型定义
│   │   ├── domain.ts       # 领域实体类型
│   │   ├── messages.ts     # 消息类型
│   │   └── chunks.ts       # Chunk 类型
│   ├── utils/              # 工具函数
│   └── constants/          # 常量
│
├── preload/                # 预加载进程
│   ├── index.ts            # ElectronAPI 实现
│   └── constants/          # IPC 通道常量
│
├── renderer/               # 渲染进程 (React)
│   ├── App.tsx             # 根布局
│   ├── main.tsx            # React 入口
│   ├── index.css           # 全局样式 + Tailwind
│   ├── components/         # UI 组件
│   │   ├── chat/           # 聊天显示、消息项、查看器
│   │   ├── common/         # 共享组件
│   │   ├── dashboard/      # 仪表盘视图
│   │   ├── layout/         # 布局组件
│   │   ├── notifications/  # 通知面板
│   │   ├── search/         # 搜索 UI
│   │   ├── settings/       # 设置页面
│   │   └── sidebar/        # 侧边栏导航
│   ├── store/              # Zustand 状态
│   │   ├── index.ts        # Store 组合
│   │   ├── types.ts        # AppState 类型
│   │   └── slices/         # 各域 slice
│   ├── hooks/              # 自定义 Hooks
│   ├── utils/              # 渲染器工具
│   ├── types/              # 类型定义
│   └── constants/          # 常量
│
└── shared/                 # 跨进程共享
    ├── types/              # 共享类型
    ├── constants/          # 共享常量
    └── utils/              # 共享工具
```

---

## 核心概念

### 1. 数据源

Claude Code 在以下位置存储数据：

| 路径 | 内容 |
|------|------|
| `~/.claude/projects/{encoded-path}/*.jsonl` | 会话文件 |
| `~/.claude/todos/{sessionId}.json` | Todo 数据 |
| `~/.claude/projects/{project}/memory/` | 项目记忆（MEMORY.md + 各层文件） |

**路径编码规则**：`/Users/name/project` → `-Users-name-project`

### 2. isMeta 标志

消息的 `isMeta` 标志决定其类型：
- `isMeta: false` = 真实用户消息（创建新的 chunk）
- `isMeta: true` = 内部消息（工具结果、系统生成）

### 3. Chunk 结构

Chunk 是时间线可视化的独立单元：

| Chunk 类型 | 描述 |
|------------|------|
| **UserChunk** | 单个用户消息及其指标 |
| **AIChunk** | 所有助手响应，包含工具执行和子代理 |
| **SystemChunk** | 命令输出/系统消息 |
| **CompactChunk** | 系统元数据/结构消息 |

每个 Chunk 包含：`timestamp`, `duration`, `metrics`（tokens, cost, tools）

### 4. 消息分类

消息通过 `MessageClassifier` 分类为 4 个类别：

| 类别 | 描述 | 处理方式 |
|------|------|----------|
| **user** | 真实用户输入 | 创建 UserChunk，右侧渲染 |
| **system** | 命令输出 `<local-command-stdout>` | 创建 SystemChunk，左侧渲染 |
| **hardNoise** | 系统元数据、提示、提醒 | 完全过滤，不显示 |
| **ai** | 所有其他消息 | 分组为 AIChunk，左侧渲染 |

### 5. 上下文注入追踪

追踪 Claude 上下文窗口中消耗 token 的内容，分为 6 个类别：

| 类别 | 类型 | 来源 |
|------|------|------|
| `claude-md` | ClaudeMdContextInjection | CLAUDE.md 文件（全局、项目、目录） |
| `mentioned-file` | MentionedFileInjection | 用户 @提及的文件 |
| `tool-output` | ToolOutputInjection | 工具执行结果（Read、Bash 等） |
| `thinking-text` | ThinkingTextInjection | 扩展思考 + 文本输出 token |
| `team-coordination` | TeamCoordinationInjection | 团队工具（SendMessage、TaskCreate 等） |
| `user-message` | UserMessageInjection | 每轮用户提示文本 |

---

## 核心服务详解

### 1. SessionParser（会话解析器）

**职责**：解析 JSONL 文件为结构化消息

```typescript
class SessionParser {
  // 解析会话文件
  async parseSession(projectId: string, sessionId: string): Promise<ParsedSession>
  
  // 处理消息
  private processMessages(messages: ParsedMessage[]): ParsedSession {
    // 单次遍历分类
    // 计算 metrics
    // 提取 Task 调用
  }
}
```

**ParsedSession 结构**：
```typescript
interface ParsedSession {
  messages: ParsedMessage[];      // 所有解析后的消息
  metrics: SessionMetrics;         // 会话指标
  taskCalls: ToolCall[];          // 所有 Task 调用
  byType: {
    user: ParsedMessage[];        // 所有用户消息
    realUser: ParsedMessage[];    // 仅真实用户消息
    internalUser: ParsedMessage[]; // 仅工具结果消息
    assistant: ParsedMessage[];   // 助手消息
    system: ParsedMessage[];      // 系统消息
    other: ParsedMessage[];       // 其他
  };
  sidechainMessages: ParsedMessage[];  // 侧链消息
  mainMessages: ParsedMessage[];       // 主线程消息
}
```

### 2. ChunkBuilder（Chunk 构建器）

**职责**：从解析后的消息构建可视化 chunk

```typescript
class ChunkBuilder {
  // 构建 chunks（4类别分类）
  buildChunks(messages: ParsedMessage[], subagents: Process[]): EnhancedChunk[]
  
  // 构建会话详情
  buildSessionDetail(session: Session, messages: ParsedMessage[], subagents: Process[]): SessionDetail
  
  // 构建瀑布图数据
  buildWaterfallData(chunks: Chunk[], processes: Process[]): WaterfallData
}
```

**Chunk 构建流程**：
```
消息分类 → 按类别分组 → 创建 Chunk → 附加子代理 → 计算 metrics
```

### 3. ProjectScanner（项目扫描器）

**职责**：扫描 `~/.claude/projects/` 目录

```typescript
class ProjectScanner {
  // 获取所有项目
  async getProjects(): Promise<Project[]>
  
  // 获取项目的会话列表
  async getSessions(projectId: string): Promise<Session[]>
  
  // 获取会话文件路径
  getSessionPath(projectId: string, sessionId: string): string
  
  // 列出子代理文件
  async listSubagentFiles(projectId: string, sessionId: string): Promise<string[]>
}
```

### 4. SubagentResolver（子代理解析器）

**职责**：解析子代理文件，检测并行执行，丰富团队元数据

```typescript
class SubagentResolver {
  // 解析会话的所有子代理
  async resolveSubagents(projectId: string, sessionId: string): Promise<Process[]>
  
  // 检测并行执行
  private detectParallelExecution(processes: Process[]): void
  
  // 丰富团队元数据（名称、颜色）
  private enrichTeamMetadata(process: Process): void
}
```

### 5. FileWatcher（文件监控器）

**职责**：监控会话文件变化，100ms 防抖

```typescript
class FileWatcher {
  // 启动监控
  start(): void
  
  // 停止监控
  stop(): void
  
  // 事件
  on('file-change', callback: (event: FileChangeEvent) => void): void
  on('todo-change', callback: (event: FileChangeEvent) => void): void
}
```

---

## IPC 通信架构

### API 组织

通过 `window.electronAPI` 暴露给渲染器：

| 域 | 方法数 | 示例 |
|----|--------|------|
| Sessions | 10 | `getProjects()`, `getSessions()`, `getSessionDetail()` |
| Repository | 2 | `getRepositoryGroups()`, `getWorktreeSessions()` |
| Validation | 2 | `validatePath()`, `validateMentions()` |
| CLAUDE.md | 3 | `readClaudeMdFiles()`, `readDirectoryClaudeMd()` |
| Config | 16 | `config.get()`, `config.update()`, `config.addTrigger()` |
| Notifications | 9 | `notifications.get()`, `notifications.markRead()` |
| Utilities | 7 | `openPath()`, `openExternal()`, `onFileChange()` |
| SSH | 8 | `ssh.connect()`, `ssh.disconnect()`, `ssh.getState()` |
| Memory | 6 | `memory.getIndex()`, `memory.readFile()` |

### IPC 结果模式

配置相关操作使用统一的 `IpcResult<T>` 包装：

```typescript
interface IpcResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// 调用示例
const config = await api.config.get();  // 自动解包，失败时抛出异常
```

---

## 状态管理

### Zustand Slices 模式

共 12 个 slice，每个遵循统一模式：

```typescript
// Slice 模式
interface ProjectSlice {
  // 数据
  projects: Project[];
  selectedProjectId: string | null;
  projectsLoading: boolean;
  projectsError: string | null;
  
  // 操作
  fetchProjects: () => Promise<void>;
  selectProject: (id: string) => void;
  // ...
}
```

### 所有 Slice 列表

| Slice | 职责 |
|-------|------|
| `projectSlice` | 项目列表、选中项目 |
| `repositorySlice` | 仓库分组、worktree |
| `sessionSlice` | 会话列表、分页、选中会话 |
| `sessionDetailSlice` | 会话详情、chunks、指标 |
| `subagentSlice` | 子代理数据、选中子代理 |
| `conversationSlice` | 消息、会话元数据 |
| `tabSlice` | 标签列表、活动标签 |
| `tabUISlice` | 每标签 UI 状态（展开状态、滚动） |
| `paneSlice` | 窗格布局、分割视图 |
| `uiSlice` | UI 标志（侧边栏可见性等） |
| `notificationSlice` | 通知、未读计数 |
| `configSlice` | 应用配置、触发器 |

### 关键模式：每标签 UI 隔离

`tabUISlice` 使用 tabId 维护独立的 UI 状态：
- `expandedAIGroupIds`, `expandedDisplayItemIds`, `expandedSubagentTraceIds`
- 确保在标签 A 中展开一个组不会影响标签 B

---

## 渲染器架构

### 组件组织

```
components/
├── chat/           # 聊天显示
│   ├── ChatHistory.tsx          # 聊天历史容器
│   ├── UserChatGroup.tsx        # 用户消息组
│   ├── AIChatGroup.tsx          # AI 响应组
│   ├── SystemChatGroup.tsx      # 系统消息组
│   ├── items/                   # 消息项组件
│   │   ├── TextItem.tsx         # 文本消息
│   │   ├── SubagentItem.tsx     # 子代理
│   │   ├── LinkedToolItem.tsx   # 工具调用
│   │   └── ...
│   ├── viewers/                 # 内容查看器
│   │   ├── CodeBlockViewer.tsx  # 代码块
│   │   ├── DiffViewer.tsx       # Diff 显示
│   │   ├── MarkdownViewer.tsx   # Markdown 渲染
│   │   └── MermaidViewer.tsx    # Mermaid 图表
│   └── SessionContextPanel/     # 上下文面板
│
├── common/         # 共享组件
│   ├── TokenUsageDisplay.tsx    # Token 使用显示
│   ├── CopyButton.tsx           # 复制按钮
│   └── ...
│
├── layout/         # 布局
│   ├── TabbedLayout.tsx         # 标签布局
│   ├── Sidebar.tsx              # 侧边栏
│   ├── TabBar.tsx               # 标签栏
│   └── PaneContainer.tsx        # 窗格容器
│
├── settings/       # 设置
│   └── NotificationTriggerSettings/  # 触发器配置
│
└── memory/         # 记忆查看器
    └── MemoryView.tsx
```

### 关键工具函数

| 文件 | 职责 |
|------|------|
| `contextTracker.ts` | 可见上下文追踪（computeContextStats） |
| `aiGroupEnhancer.ts` | AI 组增强（linkToolCallsToResults） |
| `displayItemBuilder.ts` | 显示项构建 |
| `toolLinkingEngine.ts` | 工具调用/结果链接 |
| `formatters.ts` | 显示格式化 |

---

## 数据流

### 完整数据流

```
┌─────────────────────────────────────────────────────────────────┐
│  ~/.claude/projects/{encoded-path}/{session-id}.jsonl          │
└───────────────────────────────┬─────────────────────────────────┘
                                │ 文件读取
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  SessionParser.parseSession()                                   │
│  - 逐行解析 JSONL                                               │
│  - 提取消息元数据                                                │
│  - 识别工具调用和结果                                            │
└───────────────────────────────┬─────────────────────────────────┘
                                │ ParsedSession
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  SubagentResolver.resolveSubagents()                            │
│  - 查找子代理文件                                                │
│  - 解析子代理会话                                                │
│  - 检测并行执行                                                  │
│  - 丰富团队元数据                                                │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Process[]
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  ChunkBuilder.buildChunks()                                     │
│  - 消息分类（4 类别）                                            │
│  - 构建 UserChunk / AIChunk / SystemChunk                       │
│  - 附加子代理到 AIChunk                                          │
│  - 计算 metrics                                                  │
└───────────────────────────────┬─────────────────────────────────┘
                                │ EnhancedChunk[]
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  SessionDetail                                                   │
│  { session, messages, chunks, processes, metrics }              │
└───────────────────────────────┬─────────────────────────────────┘
                                │ IPC (getSessionDetail)
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  Renderer Store (sessionDetailSlice + conversationSlice)        │
│  - 状态更新                                                      │
│  - UI 状态管理                                                   │
└───────────────────────────────┬─────────────────────────────────┘
                                │ React 渲染
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  ChatHistory 组件                                                │
│  - 渲染 chunks                                                   │
│  - 显示消息项                                                    │
│  - 工具调用详情                                                  │
│  - 子代理树                                                      │
└─────────────────────────────────────────────────────────────────┘
```

### 文件变更实时更新

```
文件变更 → FileWatcher (100ms 防抖) → IPC 'file-change' → 
Store.onFileChange → refreshSessionInPlace() → UI 更新
```

---

## 性能优化

### 1. LRU 缓存

`DataCache` 服务实现 LRU 缓存：
- 容量：50 个条目
- TTL：10 分钟
- 避免重复解析大型 JSONL 文件

### 2. 流式 JSONL 解析

`parseJsonlFile()` 逐行处理，避免一次性加载整个文件到内存。

### 3. 虚拟滚动

使用 `@tanstack/react-virtual` 处理大型列表（会话、消息）。

### 4. 防抖文件监控

`FileWatcher` 使用 100ms 防抖，避免频繁更新。

### 5. 自适应会话刷新

根据会话大小动态调整刷新频率：
- 默认：150ms
- 中等会话（>100 组）：300ms
- 长会话（>200 组）：500ms
- 超长会话（>500 组）：1000ms

### 6. 指纹匹配

`getSessionDetail` 支持传递 `knownFingerprint`，文件未变化时返回 `unchanged`，避免不必要的重新渲染。

---

## 安全考虑

### IPC 输入验证

所有 IPC 处理器验证输入参数：
- 路径包含检查（必须在项目根目录或 `~/.claude` 内）
- 参数类型验证
- 优雅降级处理

### contextBridge 安全桥接

预加载脚本通过 `contextBridge.exposeInMainWorld()` 安全暴露 API，不直接暴露 `ipcRenderer` 对象。

### 零网络调用

独立服务器模式无任何出站网络调用，可通过 `--network none` 实现最大隔离。

---

## 开发命令

```bash
# 安装依赖
pnpm install

# 开发模式（热重载）
pnpm dev

# 生产构建
pnpm build

# 类型检查
pnpm typecheck

# 代码检查和自动修复
pnpm lint:fix

# 格式化代码
pnpm format

# 运行测试
pnpm test

# 测试覆盖率
pnpm test:coverage

# 完整质量检查
pnpm check
```

---

## 扩展开发指南

### 添加新的 IPC 方法

1. 在 `src/preload/constants/ipcChannels.ts` 定义通道常量
2. 在 `src/main/ipc/{domain}.ts` 实现处理器
3. 在 `src/main/ipc/handlers.ts` 注册处理器
4. 在 `src/preload/index.ts` 添加到 ElectronAPI
5. 如需跨进程类型，更新 `@shared/types`

### 添加新的服务

1. 在 `src/main/services/{domain}/` 创建服务文件
2. 从域的 `index.ts` 导出
3. 从 `src/main/services/index.ts` 重新导出

### 添加新的 Store Slice

1. 创建 `src/renderer/store/slices/{domain}Slice.ts`
2. 导出 `create{Domain}Slice` 函数
3. 在 `src/renderer/store/index.ts` 组合到 store
4. 更新 `src/renderer/store/types.ts` 的 `AppState` 类型

---

## 部署选项

### Electron 桌面应用

支持 macOS（DMG）、Linux（AppImage/deb/rpm/pacman）、Windows（NSIS 安装程序）。

### Docker / 独立服务器

无需 Electron，可在 Docker 或任何 Node.js 环境中运行：

```bash
docker compose up
# 打开 http://localhost:3456
```

环境变量：
| 变量 | 默认值 | 描述 |
|------|--------|------|
| `CLAUDE_ROOT` | `~/.claude` | .claude 数据目录路径 |
| `HOST` | `0.0.0.0` | 绑定地址 |
| `PORT` | `3456` | 监听端口 |

---

## 总结

claude-devtools 是一个精心设计的 Electron 应用，通过三层架构实现了 Claude Code 会话的完整可视化：

1. **主进程**：负责文件系统访问、JSONL 解析、chunk 构建、子代理解析等核心业务逻辑
2. **预加载进程**：提供安全的 IPC 桥接，暴露类型化的 API
3. **渲染进程**：React 应用，使用 Zustand 管理状态，组件化渲染各种消息类型

核心技术亮点包括：
- 消息分类系统（4 类别）
- Chunk 构建机制（独立可视化单元）
- 上下文注入追踪（6 类别 token 归因）
- 实时文件监控和自适应刷新
- 完善的性能优化（LRU 缓存、虚拟滚动、防抖）

该架构具有良好的可扩展性，遵循清晰的域驱动设计原则。
