## 1. 宽度链路排查

- [x] 1.1 检查 `PaneContent` 中 statistics tab wrapper 的 class，确认它为 statistics view 提供完整宽度和高度。
- [x] 1.2 检查 `StatisticsView-cac.tsx` 根容器、header、滚动内容、toolbar、dashboard grid、section 和 table wrapper 的宽度约束。
- [x] 1.3 对照 `SettingsView` 的 `flex-1 overflow-auto` + `mx-auto max-w-2xl` 和 `DashboardView` 的 `flex-1 overflow-auto` + `mx-auto max-w-5xl` 模式，确定 stats 应复用的容器结构。
- [x] 1.4 确认现有右侧空白不是由父级 pane 未铺满导致；若父级正常，则采用居中内容方案。

## 2. 居中内容实现

- [x] 2.1 将 stats 页面外层调整为类似 settings/project 的全宽滚动容器，负责页面级垂直滚动。
- [x] 2.2 为 stats header 增加居中内容 shell，使标题、provider 描述、刷新按钮和 stale 状态与主体内容左边缘对齐。
- [x] 2.3 为 stats body 增加居中内容 shell，使用 `mx-auto w-full` 和合理 `max-w-*` 约束。
- [x] 2.4 确保垂直滚动仍由外层全宽容器承担，内层居中 shell 不创建页面级垂直滚动条。
- [x] 2.5 将 toolbar、错误态、空态、dashboard grid 放入 body 居中 shell。
- [x] 2.6 选择比 settings 更宽、适合 stats dashboard 的最大宽度，例如 `max-w-7xl` 或等效 arbitrary max-width。
- [x] 2.7 保持窄屏单列堆叠、表格内部横向滚动、趋势曲线和指标切换行为不变。

## 3. 回归测试

- [x] 3.1 更新统计面板响应式/source tests，断言 stats 使用 settings/project 同类的外层滚动容器、居中 shell 和最大内容宽度。
- [x] 3.2 更新测试断言外层滚动容器仍存在，且内层 content shell 不负责页面级垂直滚动。
- [x] 3.3 确认 CodeAgent provider 文案测试仍覆盖统计面板。

## 4. 验证

- [x] 4.1 运行 `pnpm typecheck`。
- [x] 4.2 运行统计面板 focused tests。
- [x] 4.3 运行 `pnpm build` 验证生产构建和 Tailwind 类生成。
- [x] 4.4 如环境允许，打开应用在大宽度/全屏下人工确认 stats 内容居中且右侧空白不突兀。
