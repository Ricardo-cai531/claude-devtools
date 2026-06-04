## 1. 趋势数据派生

- [x] 1.1 定义趋势指标配置，至少包含 sessions、messages、tool calls、tokens、estimated cost。
- [x] 1.2 基于 `SessionStatsBucket[]` 派生曲线 points、total、peak、average、max 和格式化文案。
- [x] 1.3 处理无 bucket、单 bucket、全 0、费用小数和大量 buckets 的边界情况。

## 2. 曲线组件

- [x] 2.1 实现轻量 SVG 折线/面积趋势图组件，不新增外部图表依赖。
- [x] 2.2 增加指标 segmented control，用于切换 sessions、messages、tool calls、tokens、estimated cost。
- [x] 2.3 增加范围总计、峰值、平均值和当前 bucket 详情展示。
- [x] 2.4 支持 hover/focus 或等效交互查看 bucket 时间标签和当前指标值。
- [x] 2.5 确保曲线在宽屏全宽布局和窄屏布局下都不固定窄宽度、不溢出。

## 3. Stats 面板集成

- [x] 3.1 用新的曲线趋势区域替换或增强现有 `Usage trend` 柱状摘要。
- [x] 3.2 确认趋势图随当前时间范围筛选和 provider 切换更新。
- [x] 3.3 确认趋势指标切换只在 renderer 内重绘，不触发新的 statistics API 请求。
- [x] 3.4 确认 CodeAgent 模式下趋势曲线只使用 CodeAgent statistics response。

## 4. 测试

- [x] 4.1 增加趋势数据派生 focused tests，覆盖不同指标、空数据、全 0 和费用格式。
- [x] 4.2 增加 renderer/source focused tests，覆盖趋势曲线组件、指标切换和 CodeAgent 文案。
- [x] 4.3 更新统计面板响应式测试，确认曲线区域兼容全宽布局。

## 5. 验证

- [x] 5.1 运行 `pnpm typecheck`。
- [x] 5.2 运行趋势曲线和统计面板相关 focused tests。
- [x] 5.3 运行 `pnpm build`。
- [x] 5.4 如环境允许，打开 stats 面板人工检查曲线在宽屏和窄屏下的视觉效果。
