## Context

TabBar 右侧目前有一组固定动作按钮：新建 Dashboard tab 的 `Plus`、统计 `BarChart3`、通知 `Bell` 和更多菜单。统计入口已经有明确图标和固定位置；Dashboard/全部工程入口虽然也在右侧，但使用 `Plus` 表示“New tab (Dashboard)”，用户很难把它理解成“首页/全部工程”。

用户希望首页展示全部工程的入口也像统计入口一样固定在右侧，并加一个表达工程/首页语义的图标。这不仅是换图标，还需要让行为从“每点一次新建一个 Dashboard tab”调整为“打开或聚焦全部工程页”。

## Goals / Non-Goals

**Goals:**

- 在 TabBar 右侧固定显示 Dashboard/全部工程入口。
- 使用明确图标表达“全部工程/首页”，避免继续用 `Plus` 造成“新建空标签”的误解。
- 点击入口时优先聚焦已有 dashboard tab；不存在时创建 dashboard tab。
- 入口的 hover、title、尺寸、颜色与统计、通知等右侧动作保持一致。
- 保持默认无 tab 时展示 DashboardView 的行为不变。

**Non-Goals:**

- 不改变 DashboardView 的项目列表内容或扫描逻辑。
- 不改变统计、通知、更多菜单和 session tab 行为。
- 不重做整个 TabBar 视觉设计。
- 不增加新的路由系统或全局导航框架。

## Decisions

1. 将 Dashboard 入口语义从 “New tab” 调整为 “All projects / Dashboard”。

   当前 `openDashboard` 按钮 title 是 `New tab (Dashboard)`，图标是 `Plus`。这更像创建行为，而不是固定导航入口。实现应改成可读 title，例如 `Open all projects` 或 `Open dashboard`，并使用项目/首页类图标。

2. Dashboard 点击行为应去重聚焦。

   统计入口 `openStatisticsTab` 已经会查找已有 statistics tab 并聚焦，Dashboard 也应采用同类行为。否则固定入口每次点击都新增 Dashboard tab，会造成 tab 噪声，也和“固定入口”语义不一致。

3. 图标优先使用 lucide 现成图标。

   可以使用 `FolderGit2`、`Folders`、`LayoutDashboard`、`Home` 等 lucide 图标。考虑 DashboardView 项目卡也使用 `FolderGit2`，实现时优先选择与“全部工程”一致的项目集合图标。

4. 保留右侧动作顺序。

   建议右侧动作顺序为：全部工程、统计、通知、更多。这样全局视图入口放在通知和更多菜单之前，符合当前统计入口所在区域的心智模型。

5. 测试采用 source/focused 行为断言。

   需要覆盖 TabBar 使用明确工程/首页图标和 title，`openDashboard` 具备 dashboard tab 去重逻辑，统计入口仍保留 `BarChart3` 和 `openStatisticsTab`。

## Risks / Trade-offs

- 更换 `Plus` 后缺少“新建 Dashboard tab”的能力 -> 固定首页入口本身应复用已有 tab；如需要强制新建，可以后续在更多菜单或快捷键中补充。
- 图标语义可能不够直观 -> 使用 tooltip/title 明确“Open all projects”，图标只做辅助。
- Dashboard 去重可能改变用户习惯 -> 该行为更符合固定导航入口，且统计入口已是这种模式。
- 如果用户想在多个 pane 中打开 Dashboard -> 首版聚焦已有 dashboard，后续可考虑修饰键强制新开。

## Migration Plan

1. 调整 `TabBar.tsx` 的右侧 Dashboard 按钮图标、title 和 hover state 命名。
2. 修改 `openDashboard` 行为，先查找已有 dashboard tab 并聚焦，不存在时创建。
3. 如需要，更新 `SortableTab.tsx` 或相关 tab 图标，保持 dashboard tab 与固定入口视觉一致。
4. 增加 focused/source tests 覆盖固定 Dashboard 入口和 dashboard 去重行为。
5. 运行 `pnpm typecheck` 和相关 tests。
