## Context

当前应用已经能够扫描本地 CLI 会话日志、解析 JSONL 文件、构建时间线 chunks，并在单个会话维度展示消息、工具调用、token、费用、上下文和进行中状态等信息。用户可以查看某个项目或某个会话的细节，但无法从全局视角快速了解所有本地会话的使用量趋势。

这个变更要新增一个“本地统计”面板，用于汇总所有会话的使用情况。它应该复用现有扫描和解析链路，而不是重新实现一套日志读取逻辑。由于当前项目已经支持 Claude Code 和 CodeAgent 两类 CLI provider，统计功能必须以 provider 为边界：用户切到 CodeAgent 时只能看到 CodeAgent 的项目与 session 统计，切到 Claude Code 时只能看到 Claude Code 的统计。

统计面板只面向本地数据分析，不引入遥测、云同步或外部上报。

## Goals / Non-Goals

**Goals:**

- 提供一个本地统计面板，集中查看所有项目和会话的使用情况。
- 支持按 provider 与时间范围筛选，包括今天、最近 7 天、最近 30 天、自定义范围和全部时间。
- 展示核心汇总指标，包括会话数、消息数、工具调用数、token 用量、预估费用、子代理数量、进行中会话和最近活动时间。
- 展示按项目、模型、工具、时间桶的统计拆分，方便判断调用量来源和使用趋势。
- 复用现有 session scanner、parser、chunk builder、metrics 与 CLI provider registry 能力。
- 适配 CodeAgent 的 session 日志结构、项目隔离规则、展示名称和 provider 选择逻辑。
- 对大量历史日志保持可接受性能，通过缓存、增量失效、加载态和安全降级避免 UI 卡顿。
- 通过共享类型同时支持 renderer IPC 与本地 HTTP API 调用。

**Non-Goals:**

- 不提供账单级精确计费，不承诺与供应商账单完全一致。
- 不上传、同步或上报任何统计数据、会话内容或派生用量数据。
- 不修改 Claude Code 或 CodeAgent 的 session 日志格式。
- 不替代现有单会话时间线和项目详情视图。
- 不在本次变更中实现跨机器或远程 workspace 的聚合统计。

## Decisions

1. 在主进程新增会话统计聚合服务。

   统计服务放在现有主进程扫描与分析服务附近，复用 provider 相关的项目发现、session 文件读取、解析、chunk 构建和 metrics 计算结果。它不直接按字符串扫描 JSONL 来“另算一套”，而是以现有解析结果为准。

   这样可以保证统计面板与现有会话详情页对同一份日志的理解一致，也能继承 CodeAgent 适配时已经处理过的日志路径、项目编码、消息结构和 provider 隔离规则。另一个方案是写一个更快的轻量 JSONL summarizer，但这会复制大量解析规则，后续很容易与 UI 行为漂移。

2. 以 CLI provider 作为统计查询的强制边界。

   统计请求必须包含当前 provider，缓存 key、文件扫描、HTTP 参数和 renderer 状态都要带上 provider 维度。CodeAgent 的统计只读取 CodeAgent 的项目目录和 session 文件，Claude Code 同理。

   这个决策优先保证用户切换 provider 后看到的是“当前工具自己的项目统计”。如果只做全局混合统计，虽然实现更简单，但会重新引入之前 provider project state 混淆的问题。

3. 定义共享统计数据契约。

   在 shared 类型中定义统计请求、时间范围、汇总 totals、时间桶、项目拆分、模型拆分、工具拆分、响应 metadata 和错误形态。renderer、preload、Electron IPC 与本地 HTTP API 都使用同一套类型。

   这样可以避免 UI 与 HTTP 端各自拼装字段，减少后续 CodeAgent 字段适配时出现两套不同统计结构的风险。

4. 通过 IPC 和本地 HTTP API 暴露统计能力。

   renderer 通过 preload bridge 调用 typed IPC 获取统计数据；本地 HTTP API 提供等价接口，支持传入 provider、时间范围和筛选参数。

   这个项目已有本地 API/bridge 模式，继续复用能让桌面 UI 和外部本地客户端拿到一致结果。统计计算只在主进程服务中实现一次。

5. 使用本地时间计算日期边界和时间桶。

   “今天”“最近 7 天”等范围按用户本地时区计算，返回值中包含实际生效的 start/end 和 bucket 粒度。短范围可以展示小时或日维度，长范围优先展示日维度，避免图表过密。

   对本地用量分析来说，本地时间比 UTC 更符合直觉。UTC 的优点是跨机器一致，但这个功能的目标是本机使用回顾。

6. 对聚合结果做缓存和失效。

   缓存 key 至少包含 provider、时间范围、项目筛选、模型筛选、工具筛选以及 session 文件新鲜度。文件 watcher 检测到相关 provider 的 session 文件新增、修改或删除时，失效对应缓存。

   大量历史 session 重新解析会影响打开面板的体验，所以需要缓存。缓存必须以 provider 为边界，否则 CodeAgent 和 Claude Code 的统计可能互相污染。

7. 构建紧凑的分析型面板 UI。

   在应用导航中增加统计入口。面板主体包含时间范围控制、核心指标卡片、趋势图或等效视觉摘要、项目/模型/工具拆分表格、加载态、空态和错误态。UI 风格应接近操作台和分析面板，信息密度适中，优先方便扫描和比较。

   这个功能是实际工具界面，不需要营销式 landing page。CodeAgent 模式下的文案、provider 名称和空态提示都应使用 CodeAgent，而不是 Claude。

## Risks / Trade-offs

- 历史日志很多时聚合可能变慢 -> 复用 scanner/parser 缓存，避免重复解析未变化文件，展示加载态，并缓存筛选结果。
- 旧 session 可能缺少 token 或费用字段 -> 对缺失数值使用 0 或 unknown 处理，同时保留其他可统计活动，不让单个会话导致整体失败。
- 预估费用可能与供应商账单不一致 -> UI 中标注为预估费用，并沿用现有 metrics 计算来源。
- 日期边界在午夜附近可能让用户困惑 -> 使用本地时间计算，并在响应 metadata 中返回实际 start/end。
- provider 数据混入会严重影响可信度 -> 所有查询、缓存和测试都必须覆盖 Claude Code / CodeAgent 隔离。
- 文件 watcher 可能频繁触发 -> 对失效做 debounce，只重算受影响 provider 和筛选范围。
- CodeAgent 日志字段可能与 Claude Code 不完全一致 -> 通过 provider adapter 归一化为统一统计输入，缺失字段安全降级。

## Migration Plan

1. 先新增共享统计类型和时间范围工具，不改变现有 session 解析行为。
2. 在主进程实现 provider-scoped 的统计聚合服务。
3. 增加 IPC、preload 和本地 HTTP API。
4. 增加 renderer store 与统计面板 UI，保持原有项目/会话导航不变。
5. 补充聚合、筛选、缓存、provider 隔离和 UI 状态测试。
6. 如需回滚，移除统计导航入口和新增 API；现有 session 日志和详情视图不受影响。

## Open Questions

- 首版是否需要导出 CSV/JSON，还是等统计面板稳定后再做导出能力？
- 自定义时间范围首版是否需要小时级粒度，还是先统一按日展示？
