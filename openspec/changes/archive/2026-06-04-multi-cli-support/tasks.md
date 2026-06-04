## 1. 类型定义与 Provider 接口

- [x] 1.1 在 `src/shared/types/` 新建 `cliProvider.ts`，定义 `CliType` 联合类型（`'claude-code' | 'codeagent'`）、`MessageTagConfig`、`EntryTypeMapping`、`SubagentMetadata`（含 `AgentMetadata` 和 `RemoteAgentMetadata`）、`CodeAgentSessionMetadata`（customTitle、prLink、tag、mode 等）等基础类型
- [x] 1.2 在 `src/main/types/` 新建 `cliProvider.ts`，定义 `CliProvider` 接口（含路径发现、消息处理、compaction 识别、可选分类覆盖、路径编解码等方法签名），特别包含 `getCompactionEntryTypes(): Set<string>` 方法
- [x] 1.3 定义 `ProviderRegistry` 类，实现 `register()`、`get()`、`getAll()`、`getDefault()` 方法，含未注册 provider 的错误处理

## 2. ClaudeCodeProvider 实现

- [x] 2.1 在 `src/main/services/providers/` 新建 `ClaudeCodeProvider.ts`，实现 `CliProvider` 接口
- [x] 2.2 将 `pathDecoder.ts` 中 `getClaudeBasePath()` / `getProjectsBasePath()` / `getTodosBasePath()` 的硬编码路径迁移到 ClaudeCodeProvider
- [x] 2.3 将 `messageTags.ts` 中的标签常量迁移到 ClaudeCodeProvider 的 `getMessageTags()` 方法
- [x] 2.4 将现有 entry 类型映射逻辑封装到 ClaudeCodeProvider 的 `getEntryTypeMapping()` 方法
- [x] 2.5 实现 `getCompactionEntryTypes()`：返回包含 `'summary'` 的集合（Claude Code 使用 `type: 'summary'` + `isCompactSummary: true`）

## 3. CodeAgentProvider 实现

- [x] 3.1 在 `src/main/services/providers/` 新建 `CodeAgentProvider.ts`，实现 `CliProvider` 接口
- [x] 3.2 实现 `getProjectsBasePath()`：支持 `CODEAGENT_STATE_DIR` > `CODEAGENT3_CONFIG_DIR` > `~/.cac/` 优先级（基于 `src/constants/brand-cac.ts` 的 `BRAND_CAC.CONFIG_DIR`）
- [x] 3.3 实现 CodeAgent entry 类型映射：新增 20+ 类型（`custom-title`、`ai-title`、`last-prompt`、`task-summary`、`tag`、`agent-name/color/setting`、`pr-link`、`mode`、`worktree-state`、`thread-goal`、`pending-goal-replacement`、`marble-origami-commit`、`marble-origami-snapshot`、`content-replacement`、`attribution-snapshot`、`speculation-accept`）
- [x] 3.4 实现 `getCompactionEntryTypes()`：返回包含 `'marble-origami-commit'` 和 `'marble-origami-snapshot'` 的集合（CodeAgent 的 compaction 机制）
- [x] 3.5 实现 `getMessageTags()`：返回与 ClaudeCodeProvider 相同的标签配置（两者共用相同的 XML 标签体系，已通过源码确认）
- [x] 3.6 实现子代理解析 `parseSubagentMetadata()`：读取 `agent-<id>.meta.json`（`AgentMetadata` 类型）和 `remote-agent-<task-id>.meta.json`（`RemoteAgentMetadata` 类型）
- [x] 3.7 实现 CodeAgent 路径编解码 `encodePath()` / `decodePath()`：基于 `src/utils/sessionStoragePortable.ts` 的 `sanitizePath()` 逻辑（替换非字母数字为 `-`，200 字符截断+hash）

## 4. Provider 注册与初始化

- [x] 4.1 在 `src/main/services/providers/` 新建 `index.ts` barrel export
- [x] 4.2 在主进程初始化时创建 ProviderRegistry 单例，注册 ClaudeCodeProvider 和 CodeAgentProvider
- [x] 4.3 确保 ProviderRegistry 可通过 IPC 访问（供 renderer 查询可用 provider 列表）

## 5. pathDecoder 通用化改造

- [x] 5.1 修改 `pathDecoder.ts`，将 `getProjectsBasePath()` / `getTodosBasePath()` 改为接受 `CliType` 参数，通过 ProviderRegistry 获取路径
- [x] 5.2 为 CodeAgent 路径编码添加 `sanitizePath()` 实现（基于 CodeAgent 源码：替换非字母数字为 `-`，200 字符截断+hash）
- [x] 5.3 更新所有调用 `getProjectsBasePath()` / `getTodosBasePath()` 的代码，传入对应的 `cliType`
- [x] 5.4 确保向后兼容：无 `cliType` 参数时默认使用 `'claude-code'`

## 6. ProjectScanner 改造

- [x] 6.1 修改 `ProjectScanner` 构造函数接受 `CliType` 参数，使用对应 provider 的基路径初始化 `projectsDir` 和 `todosDir`
- [x] 6.2 修改 `ProjectScanner.scan()` 使用 provider 的路径配置
- [x] 6.3 修改 `listSubagentFiles()` 支持 CodeAgent 的子代理目录结构（递归扫描 `subagents/` 子目录 + `remote-agents/` 目录 + `.meta.json` 侧文件）
- [x] 6.4 为 CodeAgent session 提取额外元数据（customTitle、prLink、tag、mode、threadGoal 等），附加到 SessionMetadata

## 7. SessionParser / MessageClassifier 改造

- [x] 7.1 修改 `parseJsonlFile()` 接受 `CliType` 参数，使用 provider 的 entry 类型映射
- [x] 7.2 扩展 `JsonlEntryType` 联合类型，加入 CodeAgent 特有 entry 类型（`custom-title`、`ai-title`、`tag`、`pr-link`、`mode`、`worktree-state`、`marble-origami-commit`、`marble-origami-snapshot` 等 20+ 类型）
- [x] 7.3 修改 `parseMessageType()`：对未知 entry 类型返回 `null` 而非报错（宽容处理 CodeAgent 不断新增的 entry 类型）
- [x] 7.4 修改 `MessageClassifier` 的 compact 分类逻辑：使用 provider 的 `getCompactionEntryTypes()` 替代硬编码的 `isCompactSummary` 检测
- [x] 7.5 确保 CodeAgent 特有 entry（`custom-title`、`pr-link` 等）在分类时被标记为元数据，不生成 chunk
- [x] 7.6 注意：消息标签无需差异化（两者共用相同的 `<local-command-stdout>` 等标签体系，已确认）

## 8. IPC 接口改造

- [x] 8.1 修改 `get-projects` IPC channel 接受 `cliType` 参数
- [x] 8.2 修改 `get-sessions` / `get-sessions-paginated` / `get-sessions-by-ids` IPC channels 接受 `cliType` 参数
- [x] 8.3 修改 `get-session-detail` / `get-session-groups` / `get-session-metrics` / `get-waterfall-data` IPC channels 接受 `cliType` 参数
- [x] 8.4 修改 `search-sessions` / `search-all-projects` / `find-session-by-id` / `find-sessions-by-partial-id` IPC channels 接受 `cliType` 参数
- [x] 8.5 修改 `get-subagent-detail` IPC channel 接受 `cliType` 参数
- [x] 8.6 新增 `get-providers` IPC channel，返回所有已注册 provider 的 id 和 displayName
- [x] 8.7 确保所有 IPC 在无 `cliType` 参数时默认使用 `'claude-code'`

## 9. Renderer Store 改造

- [x] 9.1 在 Zustand store 新增 `cliSlice`，管理 `selectedCliType` 状态和 `loadedProviders` 集合
- [x] 9.2 实现 `setSelectedCliType()` action：更新选中 provider 并触发项目列表重新加载
- [x] 9.3 修改 `projectSlice`：项目列表按 `cliType` 分组存储，支持多 provider 并行缓存
- [x] 9.4 修改 `sessionSlice`：session 加载时携带 `cliType` 参数
- [x] 9.5 实现惰性加载逻辑：首次选择某 provider 时才触发扫描

## 10. UI 组件开发

- [x] 10.1 新建 `CliSelector` 组件：下拉选择器，展示所有可用 provider 的 displayName
- [x] 10.2 将 `CliSelector` 集成到 Sidebar 顶部或 AppHeader 中
- [x] 10.3 修改 Sidebar 项目列表：按 provider 分组展示，每组显示 provider displayName 作为标题
- [x] 10.4 新建 `ProviderBadge` 组件：在 session 详情中显示来源 provider 标识
- [x] 10.5 新建 CodeAgent 元数据展示组件：PR 链接、自定义标题（`custom-title`/`ai-title`）、标签（`tag`）、模式（`mode`）、线程目标（`thread-goal`）等
- [x] 10.6 在 session header 中集成 `ProviderBadge` 和 CodeAgent 元数据展示

## 11. 测试

- [x] 11.1 为 `ProviderRegistry` 编写单元测试（注册、获取、默认值、未注册错误）
- [x] 11.2 为 `ClaudeCodeProvider` 编写单元测试（路径、标签、entry 映射、compaction entry types）
- [x] 11.3 为 `CodeAgentProvider` 编写单元测试（环境变量优先级、路径、entry 映射、meta.json 解析、`sanitizePath()` 编解码、compaction entry types）
- [x] 11.4 为改造后的 `pathDecoder` 编写测试（多 cliType 参数、CodeAgent sanitizePath）
- [x] 11.5 为改造后的 `ProjectScanner` 编写测试（多 provider 扫描、递归子代理目录、.meta.json 解析）
- [x] 11.6 为改造后的 `MessageClassifier` 编写测试（provider 感知的 compaction 识别、`marble-origami-commit` 分类为 compact、未知 entry 类型宽容处理）
- [x] 11.7 为 `cliSlice` 编写 Zustand store 测试
- [x] 11.8 为改造后的 IPC handlers 编写测试（cliType 参数透传、get-providers channel）
- [x] 11.9 确保现有测试全部通过（向后兼容验证）
