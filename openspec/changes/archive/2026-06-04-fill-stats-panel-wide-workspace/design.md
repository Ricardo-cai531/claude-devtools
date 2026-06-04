## Context

stats 面板当前包含汇总卡片、趋势曲线、activity、模型/工具表和项目表。之前尝试通过响应式 grid 让它在全屏时铺满，但实际效果仍然出现右侧空白。继续追求“全宽铺满”会让布局不断加复杂约束，而且统计页本身也不一定适合无限变宽：表格和曲线在过宽时会变得难扫。

新的设计方向是把 stats 视作一个居中的分析工作台：外层占满 pane 并负责滚动，内层内容拥有合理最大宽度并居中。这样右侧空白会变成左右均衡留白，而不是只在右侧出现一块奇怪空域。

现有页面已经有可参考模式：

- `SettingsView` 使用 `flex-1 overflow-auto` 作为外层滚动容器，内部使用 `mx-auto max-w-2xl px-6 py-8` 居中内容。
- `DashboardView` 使用 `relative flex-1 overflow-auto bg-surface` 作为外层滚动容器，内部使用 `relative mx-auto max-w-5xl px-8 py-12` 居中项目/搜索内容。

stats 应采用同一类结构，但最大宽度应比 settings 更宽，以容纳 dashboard grid、趋势曲线和项目表。

## Goals / Non-Goals

**Goals:**

- 先确认 `PaneContent` 到 `StatisticsView` 没有意外宽度瓶颈。
- stats 内容在宽屏/fullscreen 下居中显示，左右留白尽量均衡。
- stats 内容拥有合理最大宽度，避免模块无限拉宽导致可读性下降。
- 垂直滚动仍由 stats 页面外层容器承担，滚动条贴近 pane 边缘，而不是出现在居中内容块内部形成突兀边界。
- 窄屏下保持现有单列堆叠、表格内部横向滚动和控件换行。
- 保持趋势曲线、指标切换、刷新、stale、空态、错误态和 CodeAgent 文案不变。

**Non-Goals:**

- 不再强制 stats 内容无限铺满所有可用宽度。
- 不改变统计数据、筛选、排序、刷新或缓存行为。
- 不重新设计所有统计模块的视觉风格。
- 不改变 dashboard、settings、memory、session 等其他 tab 的布局。
- 不新增外部布局或图表依赖。

## Decisions

1. 采用与 Settings/Dashboard 一致的“外层全宽滚动，内层居中内容”结构。

   `StatisticsView` 根容器继续占满父级；滚动容器保持 `overflow-auto` 并占满 pane，类似 `SettingsView` 和 `DashboardView`。滚动容器内部新增或调整 content shell，使用 `mx-auto w-full max-w-[...] px-* py-*`，承载 toolbar、错误/空态和 dashboard grid。

   这样滚动条仍在外层 pane 边缘，内容则在可用空间中居中。替代方案是让居中内容自己滚动，但滚动条会贴在内容块右侧，反而强化“右边空白区域”的割裂感。

2. Header 和 body 使用同一居中 shell。

   如果 header 标题留在全宽左侧，而 body 居中，会显得上下不对齐。header 内部也应有相同最大宽度 shell，保证标题、刷新按钮和内容区域左边缘一致。

3. 选择固定但足够宽的最大内容宽度。

   Settings 使用 `max-w-2xl`，Dashboard 使用 `max-w-5xl`。stats 内容密度更高，应使用更宽的 shell，例如 `max-w-7xl` 或 `max-w-[1440px]`。这个宽度足够展示宽屏 dashboard，但不会让曲线和表格过度拉伸。实现时可根据现有组件密度选择最终值，并用测试固定该约束。

4. 保留容器链路检查。

   虽然目标改为居中，但仍要检查 `PaneContent` 的 statistics tab wrapper、`StatisticsView` root 和滚动容器是否具备 `w-full min-w-0 self-stretch` 或等效约束。外层不满宽会导致滚动条和居中计算都异常。

5. 保留窄屏优先的响应式规则。

   最大宽度只影响大屏。窄屏下 `w-full` 和现有 grid 规则继续生效；表格仍使用内部 `overflow-x-auto`，页面整体不横向溢出。

6. 测试关注布局约束而不是像素截图。

   focused/source tests 应断言 stats 有居中 shell、最大宽度、外层滚动容器和 CodeAgent 文案。真实视觉仍建议实现后人工打开全屏确认。

## Risks / Trade-offs

- 最大宽度太窄会显得内容拥挤 -> 选择宽松上限，并保留 2xl dashboard grid。
- 最大宽度太宽会继续像没居中 -> 在实现和人工检查中调整到空白视觉平衡。
- 滚动条位置表述可能有歧义 -> 以“滚动由外层全宽容器承担，滚动条贴 pane 边缘”为实现原则。
- 旧的“全宽铺满”测试与新方向冲突 -> 更新测试为居中最大宽度约束，不再断言禁止 `mx-auto` / `max-w-*`。

## Migration Plan

1. 检查 `PaneContent` 到 `StatisticsView` 的实际 class 链路，确认外层仍占满 pane。
2. 在 `StatisticsView-cac.tsx` 中为 header 和 body 增加 shared centered shell。
3. 将 toolbar、error/empty state、dashboard grid 放入 body centered shell。
4. 确认外层滚动容器仍占满 pane，滚动条不进入内层 content shell。
5. 更新 stats responsive/source tests，断言居中 shell、最大宽度和滚动容器结构，并参考 Settings/Dashboard 的 `overflow-auto` + `mx-auto max-w-*` 模式。
6. 运行 `pnpm typecheck`、stats focused tests 和 `pnpm build`。
