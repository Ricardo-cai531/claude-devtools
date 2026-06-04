## 1. 共享契约

- [x] 1.1 定义统计请求、时间范围、汇总 totals、时间 buckets、项目/模型/工具 breakdown、provider 信息和响应 metadata 的 shared TypeScript 类型。
- [x] 1.2 增加 provider-scoped 的筛选校验工具，支持内置时间范围、自定义范围和全部时间。
- [x] 1.3 增加时间范围归一化、本地日期边界、无效筛选参数和 provider 必填校验的单元测试。

## 2. 主进程聚合

- [x] 2.1 实现主进程 session statistics service，复用现有 provider project scanner、session parser 和 chunk/metrics 构建逻辑。
- [x] 2.2 聚合当前 provider 与筛选条件下的会话数、消息数、工具调用数、token、预估费用、子代理、进行中会话和最近活动时间。
- [x] 2.3 构建按项目、模型、工具和时间顺序 buckets 的 breakdown 数据。
- [x] 2.4 适配 CodeAgent session 日志结构，通过 provider adapter 归一化可统计字段。
- [x] 2.5 对缺失或异常 session metrics 使用安全默认值，并返回可恢复错误信息。
- [x] 2.6 基于 provider、筛选条件、scanner 新鲜度和相关 session 文件变化实现缓存 key 与失效逻辑。

## 3. API 集成

- [x] 3.1 通过 typed Electron IPC handler 暴露 statistics service。
- [x] 3.2 在 preload bridge 中增加 renderer 可调用的统计方法。
- [x] 3.3 增加等价的本地 HTTP endpoint，接收 provider 与时间范围筛选参数。
- [x] 3.4 增加 API 测试，覆盖 renderer IPC、HTTP 结果一致性、provider 隔离、CodeAgent 输入、空结果和错误响应。

## 4. Renderer 状态与导航

- [x] 4.1 增加 renderer store 状态和 actions，用于加载统计、刷新数据、选择时间范围、保存错误和记录当前 provider。
- [x] 4.2 在应用导航中增加统计入口，打开当前 CLI provider 对应的统计面板。
- [x] 4.3 确保 provider 切换后重新加载统计，并且不会显示另一个 provider 的旧数据。
- [x] 4.4 确保 CodeAgent 模式下标题、空态、错误态和 agent 名称显示为 CodeAgent。

## 5. 统计面板 UI

- [x] 5.1 构建统计面板布局，包括汇总卡片、时间范围控件、自定义日期输入、趋势图或等效视觉摘要，以及 breakdown 表格。
- [x] 5.2 增加加载态、空态、stale 状态和可恢复错误态。
- [x] 5.3 增加可排序的项目、模型和工具 breakdown 表格，并使用 shared statistics response 渲染。
- [x] 5.4 确保面板在桌面和窄屏宽度下保持响应式，文本不重叠、不溢出。

## 6. 验证

- [x] 6.1 增加聚合 totals、时间筛选、缓存复用、缓存失效、provider 隔离和 CodeAgent session 适配的 focused tests。
- [x] 6.2 增加 renderer 测试，覆盖面板状态流转、筛选变化、CodeAgent 名称展示、空态和错误态。
- [x] 6.3 运行 `pnpm typecheck`。
- [x] 6.4 运行统计功能 focused tests 和相关现有 session parsing tests。
- [x] 6.5 运行 `pnpm test`，如果完整测试不适合本次执行，则记录剩余测试缺口。
