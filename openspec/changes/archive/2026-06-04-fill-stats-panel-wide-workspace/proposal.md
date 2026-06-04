## Why

统计面板在大窗口下仍然出现右侧空白。继续强行“铺满全部宽度”会让布局越来越复杂，而且统计面板本身也有适合扫描的最大宽度：曲线、卡片和表格无限拉宽后并不一定更好读。

这个变更合并两个方向：先检查 stats 从 pane 到内容的宽度链路；如果无法自然铺满，就改为居中的仪表盘画布，并优化滚动条/滚动边界，让右侧空白变成有意的均衡留白，而不是单侧布局缺口。

## What Changes

- 检查 statistics tab 从 `PaneContent` 到 `StatisticsView` 的父子容器宽度链路，确认是否存在意外 shrink 或窄内容约束。
- 不再把“强制铺满全部宽度”作为唯一目标；实现采用“外层全宽滚动，内层内容居中”的布局策略。
- 为 stats header 和 body 使用一致的居中内容 shell，宽屏/fullscreen 下左右留白尽量均衡。
- 参考 project/dashboard 和 settings 页面的实现方式：外层全宽 `overflow-auto`，内层 `mx-auto max-w-*` 居中内容。
- 为 stats 内容设置合理最大宽度，避免曲线、卡片、表格无限拉伸。
- 垂直滚动由 stats 外层全宽容器承担，避免内层居中内容自己产生页面级滚动条。
- 保持窄屏下单列堆叠、表格内部横向滚动、趋势曲线、指标切换和 CodeAgent 文案不变。
- 不改变统计数据接口、聚合逻辑、provider 隔离、筛选行为或缓存策略。

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-session-stats`: 统计面板在宽屏/fullscreen 下应采用居中的最大内容宽度和自然滚动边界，避免右侧空白显得突兀；不再要求无限铺满全部可用宽度。

## Impact

- 主要影响 `src/renderer/components/stats/StatisticsView-cac.tsx` 的布局容器。
- 可能影响统计面板响应式/source tests。
- 通常不需要修改 `PaneContent`；只有确认 wrapper 是宽度瓶颈时才做 statistics 专用调整。
- 不影响主进程统计服务、IPC、HTTP API、shared 类型、趋势数据派生和 provider 选择。
