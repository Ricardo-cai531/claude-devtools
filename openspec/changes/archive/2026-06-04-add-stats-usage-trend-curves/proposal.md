## Why

当前 stats 面板有基础柱状趋势摘要，但还不够直观，用户难以像在 cc-switch 这类工具里一样快速看出使用趋势、峰值、变化方向和不同指标之间的关系。增加曲线趋势图后，统计面板可以更清楚地展示用户在不同时间段的调用量、token、费用和会话活跃度变化。

这个变更要在本地统计面板中加入更适合“看趋势”的曲线可视化，让用户按时间范围查看自己的使用走势，同时继续兼容 CodeAgent 和 Claude Code 的 provider 隔离。

## What Changes

- 在 stats 面板新增 cc-switch 风格的使用趋势曲线区域，用折线/面积线展示时间序列变化。
- 支持在趋势图中切换或对比关键指标，例如 sessions、messages、tool calls、tokens、estimated cost。
- 在趋势图中展示 bucket 标签、数值、峰值/当前值等辅助信息，帮助用户快速判断使用高峰和变化趋势。
- 保留现有按时间范围筛选逻辑，趋势曲线随 today、last 7 days、last 30 days、custom、all 等范围更新。
- 适配 CodeAgent：曲线只展示当前 provider 的本地 session 数据，不混入其他 provider。
- 优先复用现有 `SessionStatsBucket` 数据；如需要更细的曲线信息，再在 shared 类型和聚合服务中做最小扩展。
- 不新增遥测，不上传统计数据，不依赖外部网络。

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-session-stats`: 统计面板需要提供曲线化的使用趋势展示，支持用户按时间范围观察调用量、token、费用和活动变化，并保持 provider 隔离。

## Impact

- 主要影响统计面板 renderer 组件和可能的 shared stats 类型。
- 可能影响主进程统计聚合服务，如果趋势图需要补充 bucket 指标或派生趋势 metadata。
- 需要新增或更新 renderer tests 和 focused aggregation tests，覆盖曲线数据、指标切换、空数据、CodeAgent provider 和时间范围筛选。
- 不影响现有 session 日志格式、统计 API 的基本调用方式和 provider 选择逻辑。
