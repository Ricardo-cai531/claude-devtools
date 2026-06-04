## Context

当前本地统计面板已经有按时间 bucket 的基础趋势展示，但表现形式偏简单，主要用于占位式查看 token 柱状变化。用户希望参考 cc-switch 的体验，用曲线来观察自己的使用趋势。这里的“参考 cc-switch”理解为：趋势区域应更像使用量仪表盘，能够展示连续时间变化、峰值、当前范围内的使用走势，并允许用户在多个关键指标之间切换或对比。

现有 `SessionStatsResponse.buckets` 已经包含 `sessions`、`messages`、`toolCalls`、`totalTokens`、`estimatedCostUsd`，这些字段足以支持首版曲线趋势图。除非实现中发现需要补充派生字段，否则不应先改 API。

## Goals / Non-Goals

**Goals:**

- 在 stats 面板提供曲线化的使用趋势展示，替代或增强现有简单柱状趋势。
- 支持用户查看多个关键指标的趋势，包括 sessions、messages、tool calls、tokens 和 estimated cost。
- 曲线图随当前 provider 和时间范围筛选更新，严格使用当前 provider 的本地统计 buckets。
- 在 hover/focus 或等效交互中展示 bucket 时间、指标值和辅助信息。
- 在无数据、单点数据、极端数值、费用很小等情况下保持可读和稳定。
- 不引入外部遥测、不上传数据、不依赖外部网络。

**Non-Goals:**

- 不实现远程账单、供应商级成本校准或云端调用量同步。
- 不做跨机器趋势聚合。
- 不实现完整 BI 图表系统、任意维度拖拽或复杂多轴分析。
- 不强制引入大型图表库；首选轻量 SVG/React 实现。

## Decisions

1. 首版使用现有 buckets 作为趋势数据源。

   `SessionStatsBucket` 已包含趋势所需的核心指标，renderer 可以直接从 `sessionStats.buckets` 派生曲线 points。这样不会扩大主进程聚合和 API 变更面。若后续需要同比、移动平均或配额线，再单独扩展 shared contract。

2. 使用轻量 SVG 曲线组件，而不是新增图表库。

   统计面板只需要少量折线/面积线、点位、hover tooltip 和指标切换。自建 SVG 组件可以保持 bundle 轻、样式可控，并避免引入与现有 Tailwind 风格不一致的第三方默认视觉。

   替代方案是引入 Recharts/ECharts 等库，但这会增加依赖、bundle 和样式适配成本；对于首版趋势曲线有点重。

3. 指标切换使用 segmented control。

   趋势区顶部提供 sessions、messages、tools、tokens、cost 等指标切换。首版以单指标曲线为主，避免多指标单位不同导致双轴混乱。可以在曲线旁显示范围总计、峰值和平均值，帮助用户理解当前曲线。

4. 曲线需要处理数据边界。

   无 bucket 时展示空态；单个 bucket 时展示一个稳定点和基线；所有值为 0 时展示平坦基线和零值说明；费用使用 `formatCost`，其他数值使用 compact/number 格式。

5. 曲线视觉服从统计面板布局。

   曲线区域应占据宽屏主要区域，并在窄屏下保持固定最小高度、文字不重叠。它不应再次引入右侧空白或固定窄宽度。

## Risks / Trade-offs

- 单指标切换不如多线对比直观 -> 首版降低单位混乱风险，后续可以增加“compare”模式。
- SVG hover 在测试环境难精确验证 -> 通过数据派生函数和源结构测试覆盖核心逻辑，交互用 focused component/source tests 固定。
- 时间 bucket 很多时点位过密 -> 限制渲染点数或根据现有 buckets 粒度抽样显示 label，但曲线路径仍可使用完整数据或最近合理数量。
- all time 范围跨度很大 -> 使用现有 bucket granularity，并在 UI 上优先展示趋势形态而不是每个 tick 标签。

## Migration Plan

1. 新增趋势曲线组件或在 `StatisticsView-cac.tsx` 中拆出曲线渲染 helper。
2. 从 `SessionStatsBucket[]` 派生当前指标 points、max、total、peak、average 和 tooltip 文案。
3. 替换或增强现有 Usage trend 柱状摘要，提供指标 segmented control 和 SVG 曲线。
4. 保持 CodeAgent provider 隔离、时间范围筛选和全宽布局不变。
5. 增加 focused tests，覆盖趋势指标、空态/零值、CodeAgent 文案和源结构。
6. 运行 `pnpm typecheck`、focused tests 和 `pnpm build`。
