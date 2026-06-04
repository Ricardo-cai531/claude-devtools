## ADDED Requirements

### Requirement: 使用趋势曲线
系统 SHALL 在本地统计面板中提供曲线化的使用趋势图，用于展示当前 provider 和时间范围下的会话使用变化。

#### Scenario: 展示 token 使用趋势曲线
- **WHEN** 当前筛选范围内存在多个时间 bucket
- **THEN** 统计面板展示按时间顺序连接的 token 使用趋势曲线
- **THEN** 曲线点位来自当前 provider 的本地 session statistics buckets

#### Scenario: 趋势曲线随时间范围更新
- **WHEN** 用户切换今天、最近 7 天、最近 30 天、自定义范围或全部时间
- **THEN** 趋势曲线使用新筛选范围对应的 buckets 重新渲染
- **THEN** 曲线不保留上一时间范围的点位或摘要

#### Scenario: CodeAgent 趋势不混入 Claude Code
- **WHEN** 当前 provider 是 CodeAgent
- **THEN** 趋势曲线只使用 CodeAgent session buckets
- **THEN** 不包含 Claude Code 的会话、token、费用或工具调用数据

### Requirement: 趋势指标切换
系统 SHALL 允许用户在趋势图中切换至少 sessions、messages、tool calls、tokens 和 estimated cost 等使用指标。

#### Scenario: 切换到工具调用趋势
- **WHEN** 用户在趋势图中选择 tool calls 指标
- **THEN** 曲线按每个 bucket 的工具调用数绘制
- **THEN** 趋势摘要显示工具调用相关数值

#### Scenario: 切换到费用趋势
- **WHEN** 用户在趋势图中选择 estimated cost 指标
- **THEN** 曲线按每个 bucket 的预估费用绘制
- **THEN** 数值使用费用格式展示

#### Scenario: 指标切换不重新扫描 session
- **WHEN** 用户只切换趋势图指标
- **THEN** 系统在 renderer 中基于已加载的 statistics response 重新绘制曲线
- **THEN** 不触发新的 session 扫描或统计 API 请求

### Requirement: 趋势曲线辅助信息
系统 SHALL 在趋势图中提供当前指标的范围总计、峰值、平均值和 bucket 级详情，帮助用户判断使用趋势。

#### Scenario: 展示范围摘要
- **WHEN** 趋势曲线渲染完成
- **THEN** 面板展示当前指标在筛选范围内的总计、峰值和平均值

#### Scenario: 查看 bucket 详情
- **WHEN** 用户 hover、focus 或使用等效方式查看曲线上的某个 bucket
- **THEN** 面板展示该 bucket 的时间标签和当前指标数值

#### Scenario: 空数据趋势降级
- **WHEN** 当前筛选范围没有 buckets 或所有 bucket 都没有活动
- **THEN** 趋势区域展示空态或零值基线
- **THEN** 不展示误导性的随机曲线

### Requirement: 趋势曲线布局适配
系统 SHALL 让使用趋势曲线在宽屏和窄屏下都保持可读，并与统计面板全宽布局兼容。

#### Scenario: 宽屏曲线占据主要分析区域
- **WHEN** 用户在宽屏或全屏窗口打开统计面板
- **THEN** 趋势曲线占据统计面板的主要横向分析区域
- **THEN** 不因为曲线组件固定宽度导致右侧空白

#### Scenario: 窄屏曲线保持可读
- **WHEN** 用户在窄屏窗口打开统计面板
- **THEN** 趋势曲线按可用宽度缩放
- **THEN** 指标切换控件和摘要信息不重叠、不溢出
