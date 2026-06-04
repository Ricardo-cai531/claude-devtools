## 1. TabBar 入口

- [x] 1.1 将 TabBar 右侧 Dashboard/全部工程按钮从 `Plus` 图标调整为项目/首页语义图标。
- [x] 1.2 更新按钮 title/tooltip，使其表达“打开全部工程”或 “Open dashboard”，而不是 “New tab”。
- [x] 1.3 保持右侧固定动作组顺序清晰：全部工程、统计、通知、更多菜单。
- [x] 1.4 保持按钮尺寸、hover 样式和统计入口一致。

## 2. Dashboard tab 行为

- [x] 2.1 修改 `openDashboard`，优先查找已有 dashboard tab 并聚焦。
- [x] 2.2 如果不存在 dashboard tab，则创建并激活新的 dashboard tab。
- [x] 2.3 确认无 tab 时默认 DashboardView 展示行为不变。

## 3. 测试

- [x] 3.1 增加或更新 TabBar/source focused tests，覆盖固定全部工程入口图标、title 和右侧动作组。
- [x] 3.2 增加或更新 tab slice tests，覆盖 `openDashboard` 去重聚焦和不存在时创建。
- [x] 3.3 确认统计入口仍使用统计图标并调用 `openStatisticsTab`。

## 4. 验证

- [x] 4.1 运行 `pnpm typecheck`。
- [x] 4.2 运行 TabBar/tab slice 相关 focused tests。
- [x] 4.3 如变更触及构建敏感 imports，运行 `pnpm build`。
