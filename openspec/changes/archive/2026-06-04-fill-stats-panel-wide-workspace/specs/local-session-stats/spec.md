## ADDED Requirements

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
