## Why

当前 TabBar 右侧已经有统计入口图标，但“首页/全部工程”入口仍表现为一个 `Plus` 新建标签按钮，语义不够清楚，也容易让用户以为它只是新建空标签。用户希望“展示全部工程的首页”也像统计入口一样固定在右侧，并使用明确图标。

这个变更要把 Dashboard/全部工程入口升级为固定右侧动作按钮，让用户可以随时一键回到全部工程页，并且行为和统计入口保持一致、可预期。

## What Changes

- 在 TabBar 右侧固定动作区增加或调整 Dashboard/全部工程入口。
- 使用能表达“首页/全部工程/项目列表”的 lucide 图标，而不是仅用 `Plus` 表示新建。
- Dashboard 入口应和统计入口一样固定显示在右侧动作组中。
- 点击 Dashboard 入口时优先聚焦已有 dashboard tab；如果不存在则创建并激活 dashboard tab，避免每次点击都打开重复首页。
- 保持统计、通知、更多菜单等右侧动作不受影响。
- 保持默认无 tab 时仍展示 DashboardView 的行为不变。

## Capabilities

### New Capabilities

- `tabbar-pinned-actions`: 管理 TabBar 右侧固定动作入口，包括 Dashboard/全部工程、统计、通知等可随时访问的应用级视图。

### Modified Capabilities

None.

## Impact

- 主要影响 `src/renderer/components/layout/TabBar.tsx` 和 `src/renderer/store/slices/tabSlice.ts`。
- 可能影响 tab 类型展示图标或 `SortableTab.tsx` 中 dashboard tab 的图标一致性。
- 需要补充或更新 renderer/source focused tests，覆盖固定 Dashboard 图标入口、去重聚焦行为和统计入口不回归。
- 不影响 session 解析、统计聚合、provider 隔离或项目扫描逻辑。
