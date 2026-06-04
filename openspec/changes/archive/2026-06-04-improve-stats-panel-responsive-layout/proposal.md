## Why

当前本地统计功能已经能展示需要的数据，但面板视觉质量和响应式布局不足：窄屏时控件与表格容易显得拥挤，宽屏或全屏时内容仍按单列堆叠，右侧会出现大面积空白，降低了统计面板作为分析工具的可用性。

这个变更要把统计面板从“能看数据”提升为“适合长期查看和比较数据”的操作台界面，让它在不同窗口宽度下都能充分利用空间、保持信息密度和视觉秩序。

## What Changes

- 优化统计面板整体布局，增加响应式内容网格，让宽屏下趋势、汇总、项目、模型和工具信息能并排组织。
- 重新设计统计页顶部区域、时间范围控件、刷新/stale 状态和自定义日期输入，避免窄屏溢出或互相挤压。
- 改进汇总指标卡片的尺寸、排布和层级，使桌面全屏时不会只占左侧小块区域。
- 优化趋势图和 breakdown 表格的布局关系，宽屏下减少右侧空白，窄屏下自然堆叠。
- 保持 CodeAgent / Claude Code provider 文案和现有统计数据契约不变。
- 不新增外部依赖、不改变统计聚合 API、不改变本地 session 数据读取逻辑。

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-session-stats`: 统计面板 UI 必须具备可用的响应式布局，在宽屏/fullscreen 下充分利用横向空间，在窄屏下保持内容不重叠、不溢出，并保持 CodeAgent 文案正确。

## Impact

- 主要影响 `src/renderer/components/stats/StatisticsView-cac.tsx` 和相关样式/测试。
- 可能影响统计 tab 的视觉回归测试或 renderer component tests。
- 不影响主进程统计聚合、IPC、HTTP API、shared 类型和 provider 隔离逻辑。
- 需要补充或调整 UI 层测试，覆盖宽屏布局、窄屏堆叠、控件换行、空态/错误态展示和 CodeAgent 名称展示。
