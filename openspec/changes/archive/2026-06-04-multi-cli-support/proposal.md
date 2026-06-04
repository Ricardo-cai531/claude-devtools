## Why

claude-devtools 目前仅支持 Claude Code CLI 的 session 可视化，所有发现、解析、分类逻辑都硬编码了 `~/.claude/` 路径和 Claude 特有的消息结构。CodeAgent CLI（存储在 `~/.cac/`）采用极其相似的 JSONL session 格式和消息结构（同源 Anthropic API，共享相同的 content block 类型和 XML 消息标签），但存在关键差异：不同的存储基路径、不同的 compaction 机制（`marble-origami-*` vs `summary`）、丰富的额外元数据 entry 类型（`custom-title`、`pr-link`、`thread-goal` 等）以及 `.meta.json` 侧文件子代理元数据。用户需要在同一界面中选择不同的 CLI 工具来查看对应的 session 信息。

## What Changes

- 引入 **CLI Provider 抽象层**：定义统一的 `CliProvider` 接口，封装不同 CLI 工具的路径发现、entry 类型解析、compaction 识别等差异
- 新增 **CodeAgent Provider**：实现 CodeAgent CLI 的 provider（`~/.cac/` 路径、`marble-origami-*` compaction 识别、`.meta.json` 子代理信息、丰富的元数据 entry 类型）
- 修改 **ProjectScanner**：支持多基路径扫描，按 provider 分组展示项目
- 修改 **SessionParser / MessageClassifier**：通过 provider 配置适配不同的 compaction entry 类型和分类规则（消息标签 ` <local-command-stdout>` 等两者共用，无需差异化）
- 新增 **CLI 选择 UI**：在 sidebar 或设置中让用户选择/切换当前查看的 CLI 工具
- 修改 **路径解析**：`pathDecoder` 通用化，支持 `~/.claude/` 和 `~/.cac/` 两种基路径和编码规则
- 新增 **Provider 注册机制**：方便未来扩展更多 CLI 工具

## Capabilities

### New Capabilities
- `cli-provider-registry`: CLI Provider 注册与发现机制，定义 CliProvider 接口、注册表、运行时选择
- `codeagent-provider`: CodeAgent CLI 的完整 provider 实现（路径发现、`marble-origami-*` compaction 识别、`.meta.json` 子代理解析、元数据 entry 处理）
- `cli-selector-ui`: 前端 CLI 工具选择器 UI，支持切换当前查看的 CLI 工具，显示各 provider 的项目列表

### Modified Capabilities

（无已有 spec 需要修改，这是首次建立 spec 体系）

## Impact

- **核心服务层**：`ProjectScanner`、`SessionParser`、`MessageClassifier`、`ChunkBuilder`、`pathDecoder` 需要接受 provider 参数或依赖注入
- **IPC 接口**：所有涉及项目扫描和 session 加载的 IPC channel 需要传递 `cliType` 参数
- **Renderer Store**：Zustand store 需要跟踪当前选中的 CLI provider，项目列表按 provider 分组
- **UI 组件**：Sidebar 需要增加 CLI 选择器；项目列表可能按 CLI 分组展示
- **类型系统**：新增 `CliType` 联合类型、`CliProvider` 接口、各 provider 的配置类型；扩展 `JsonlEntryType` 和 `MessageType` 联合类型
- **向后兼容**：Claude Code 作为默认 provider，不影响现有功能；所有硬编码路径改为通过 provider 获取
