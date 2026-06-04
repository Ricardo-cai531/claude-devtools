## ADDED Requirements

### Requirement: Provider 维度的本地统计聚合
系统 SHALL 按当前选择的 CLI provider 聚合本地会话统计，并且不得混合其他 provider 的会话数据。

#### Scenario: CodeAgent 统计不包含 Claude Code 会话
- **WHEN** 用户在 CodeAgent provider 下打开统计面板
- **THEN** 聚合 totals 和各类 breakdown 只包含 CodeAgent session 文件
- **THEN** 结果不包含 Claude Code 的项目、会话或缓存数据

#### Scenario: Claude Code 统计不包含 CodeAgent 会话
- **WHEN** 用户在 Claude Code provider 下打开统计面板
- **THEN** 聚合 totals 和各类 breakdown 只包含 Claude Code session 文件
- **THEN** 结果不包含 CodeAgent 的项目、会话或缓存数据

### Requirement: CodeAgent session 适配
系统 SHALL 能够从 CodeAgent 的本地项目与 session 日志中提取统计所需的统一指标，并在缺失 Claude Code 专有字段时安全降级。

#### Scenario: CodeAgent 会话可被统计
- **WHEN** CodeAgent 项目目录中存在有效 session 日志
- **THEN** 统计面板展示这些 session 的会话数、消息数、工具调用数、token 用量、预估费用和最近活动时间

#### Scenario: CodeAgent 缺失字段不会导致统计失败
- **WHEN** CodeAgent session 中缺少某些 Claude Code 专有字段
- **THEN** 系统使用 provider adapter 归一化可用字段
- **THEN** 缺失指标显示为 0 或 unknown，统计请求仍然成功返回

### Requirement: 时间范围筛选
系统 SHALL 支持按今天、最近 7 天、最近 30 天、自定义日期范围和全部时间筛选统计。

#### Scenario: 内置时间范围生效
- **WHEN** 用户选择最近 7 天
- **THEN** 统计结果只包含最近 7 个本地日历日内的 session 和活动

#### Scenario: 自定义时间范围生效
- **WHEN** 用户选择自定义开始日期和结束日期
- **THEN** 统计结果只包含该本地日期闭区间内的 session 和活动

#### Scenario: 全部时间范围生效
- **WHEN** 用户选择全部时间
- **THEN** 统计结果包含当前 provider 下所有可解析的本地 session

### Requirement: 汇总指标
系统 SHALL 为当前筛选条件展示会话数、消息数、工具调用数、token 用量、预估费用、子代理数量、进行中会话和最近活动时间。

#### Scenario: 汇总卡片随筛选条件更新
- **WHEN** 用户切换 provider 或时间范围
- **THEN** 汇总卡片更新为新筛选条件对应的统计结果

#### Scenario: 缺失指标不会中断聚合
- **WHEN** 某个 session 不包含 token 或费用指标
- **THEN** 系统仍统计可用活动
- **THEN** 缺失的数值指标按 0 或 unknown 处理，不导致整次统计失败

### Requirement: 统计拆分
系统 SHALL 为当前筛选条件提供按项目、模型、工具和时间桶的统计拆分。

#### Scenario: 展示项目拆分
- **WHEN** 多个项目存在匹配的 session
- **THEN** 面板展示每个项目的会话数、消息数、token、预估费用和工具调用数

#### Scenario: 展示工具拆分
- **WHEN** 匹配 session 中存在工具调用
- **THEN** 面板展示工具名称、调用次数和相关活动统计

#### Scenario: 展示时间趋势
- **WHEN** 当前筛选范围加载完成
- **THEN** 面板展示按时间顺序排列的 buckets，用于查看用量趋势

### Requirement: 统计面板 UI
系统 SHALL 从应用导航中提供本地统计面板入口，并展示筛选控件、汇总卡片、趋势图或等效视觉摘要，以及可排序的拆分表格。

#### Scenario: 打开统计面板
- **WHEN** 用户从应用导航选择统计视图
- **THEN** 应用显示当前 provider 对应的统计面板

#### Scenario: CodeAgent 模式显示正确名称
- **WHEN** 当前 provider 是 CodeAgent
- **THEN** 统计面板、空态、错误态和标题文案使用 CodeAgent 名称
- **THEN** 不显示 Claude 作为当前 agent 名称

#### Scenario: 展示空态
- **WHEN** 当前筛选条件下没有匹配 session
- **THEN** 面板展示空态，而不是空白图表或误导性的纯零表格

#### Scenario: 展示错误态
- **WHEN** session 扫描或解析导致统计加载失败
- **THEN** 面板展示可恢复的错误态
- **THEN** 应用其他导航仍可继续使用

### Requirement: 本地-only 行为
系统 SHALL 仅从本地 session 数据计算和展示统计，不得向外部服务发送统计、会话内容或派生用量数据。

#### Scenario: 刷新统计保持本地
- **WHEN** 用户刷新统计面板
- **THEN** 应用只读取本地 session 数据
- **THEN** 不执行外部遥测或分析网络请求

### Requirement: 缓存与失效
系统 SHALL 缓存昂贵的聚合计算，并在相关 provider 的 session 文件变化后失效对应缓存。

#### Scenario: 重复请求复用缓存
- **WHEN** 用户在相关文件未变化时请求相同 provider 和筛选条件
- **THEN** 系统返回统计结果时不重新解析所有未变化 session 文件

#### Scenario: 文件变化使统计失效
- **WHEN** 当前 provider 的 session 文件被新增、修改或删除
- **THEN** 下一次统计请求反映变化后的本地 session 数据

#### Scenario: Provider 缓存互不污染
- **WHEN** CodeAgent 的 session 文件发生变化
- **THEN** 系统只失效 CodeAgent 相关统计缓存
- **THEN** Claude Code 的统计缓存不因此被污染或替换

### Requirement: Typed API 访问
系统 SHALL 通过 typed renderer IPC contract 和等价的本地 HTTP API 暴露统计能力，API 接受 provider 和时间范围筛选参数。

#### Scenario: Renderer 请求统计
- **WHEN** renderer 通过 preload bridge 请求统计
- **THEN** 它收到符合 shared contract 的 typed statistics response

#### Scenario: HTTP client 请求统计
- **WHEN** 本地 HTTP client 使用 provider 和时间范围参数请求 session statistics
- **THEN** 响应包含与 renderer API 在相同筛选条件下等价的 totals 和 breakdowns
