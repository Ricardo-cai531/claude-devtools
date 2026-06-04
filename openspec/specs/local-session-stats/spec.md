## Requirements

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

### Requirement: 统计面板响应式布局
系统 SHALL 在不同窗口宽度下为本地统计面板提供响应式布局，避免内容重叠、页面级横向溢出或宽屏大面积空白。

#### Scenario: 宽屏充分利用横向空间
- **WHEN** 用户在宽屏或全屏窗口中打开统计面板
- **THEN** 面板将汇总指标、趋势图和 breakdown 区域组织为多列或分区布局
- **THEN** 主要内容不会只堆叠在左侧并在右侧留下大面积未使用空白

#### Scenario: 中等宽度保持清晰层级
- **WHEN** 用户在中等宽度窗口中打开统计面板
- **THEN** 面板以较少列数展示核心指标、趋势和 breakdown
- **THEN** 各模块之间的标题、数值和表格内容保持可读且不互相遮挡

#### Scenario: 窄屏自然堆叠
- **WHEN** 用户在窄屏窗口中打开统计面板
- **THEN** 面板将主要模块按单列或等效移动端布局堆叠
- **THEN** 页面主体不产生页面级横向滚动
- **THEN** 字段较多的表格仅在表格容器内部横向滚动

### Requirement: 统计面板工具栏自适应
系统 SHALL 让统计面板顶部的时间范围控件、自定义日期输入、刷新按钮和状态提示在可用宽度变化时保持可访问和可读。

#### Scenario: 宽屏工具栏分组展示
- **WHEN** 用户在宽屏窗口中查看统计面板工具栏
- **THEN** 时间范围控件、自定义日期输入、刷新按钮和 stale 状态按清晰分组展示
- **THEN** 控件不拉伸到难以扫描的宽度

#### Scenario: 窄屏工具栏换行展示
- **WHEN** 用户在窄屏窗口中查看统计面板工具栏
- **THEN** 工具栏控件按可用宽度自动换行
- **THEN** 刷新按钮、自定义日期输入和时间范围选项仍然可见并可点击

### Requirement: 统计面板视觉质量
系统 SHALL 使用与应用现有操作台风格一致的视觉层级、间距和表格密度，让统计面板适合扫描、比较和重复查看。

#### Scenario: 汇总卡片保持稳定尺寸
- **WHEN** 统计数据加载完成
- **THEN** 汇总卡片在不同窗口宽度下保持稳定的最小尺寸和清晰的数值层级
- **THEN** 长数值以紧凑格式或截断策略展示，不挤压相邻卡片

#### Scenario: 空态和错误态适配布局
- **WHEN** 当前筛选条件无数据或统计加载失败
- **THEN** 空态或错误态在统计面板主内容区域内以合理宽度展示
- **THEN** 它们不会破坏宽屏或窄屏布局

#### Scenario: CodeAgent 文案保持正确
- **WHEN** 当前 provider 是 CodeAgent
- **THEN** 优化后的统计面板标题、说明、空态和错误相关文案继续使用 CodeAgent 名称
- **THEN** 不显示 Claude 作为当前 agent 名称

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

### Requirement: 统计面板居中内容区
系统 SHALL 在宽屏或全屏窗口下将 stats 面板主要内容居中展示，并使用合理最大内容宽度，让右侧空白不再表现为单侧布局缺口。

#### Scenario: 宽屏内容居中
- **WHEN** 用户在宽屏或全屏窗口打开 stats 面板
- **THEN** stats 的 header 内容和主体内容使用一致的居中内容区
- **THEN** 左右留白尽量均衡，而不是内容靠左、空白集中在右侧

#### Scenario: 内容有最大宽度
- **WHEN** stats 面板可用宽度超过适合扫描的 dashboard 宽度
- **THEN** stats 内容区不再无限拉伸
- **THEN** 曲线、卡片和表格保持稳定可读的最大宽度

### Requirement: 统计面板滚动边界自然
系统 SHALL 让 stats 页面滚动条和内容边界在宽屏下保持自然关系，避免滚动条或滚动容器边界让右侧空白显得突兀。

#### Scenario: 外层容器承担垂直滚动
- **WHEN** stats 内容高度超过 pane 高度
- **THEN** 垂直滚动由占满 pane 的外层 stats 容器承担
- **THEN** 居中内容区内部不再创建独立的页面级垂直滚动条

#### Scenario: 内容边界与留白协调
- **WHEN** stats 面板出现宽屏留白
- **THEN** 留白围绕居中内容区分布
- **THEN** 滚动条、内容边框和背景不会形成明显的单侧空白断层

### Requirement: 居中布局保持窄屏可用
系统 SHALL 在引入居中最大宽度后继续保持 stats 面板窄屏布局、趋势曲线和 CodeAgent 文案可用。

#### Scenario: 窄屏仍然占满可用宽度
- **WHEN** 用户在窄屏窗口打开 stats 面板
- **THEN** stats 内容区占满可用宽度
- **THEN** 主要模块继续单列堆叠，表格仍只在表格容器内部横向滚动

#### Scenario: 趋势曲线继续响应式显示
- **WHEN** stats 面板展示使用趋势曲线
- **THEN** 曲线在居中内容区内按可用宽度缩放
- **THEN** 指标切换和趋势摘要不重叠、不溢出

#### Scenario: CodeAgent 文案保持正确
- **WHEN** 当前 provider 是 CodeAgent
- **THEN** stats 面板标题、说明、空态和趋势相关文案继续显示 CodeAgent 名称
- **THEN** 不显示 Claude 作为当前 agent 名称
