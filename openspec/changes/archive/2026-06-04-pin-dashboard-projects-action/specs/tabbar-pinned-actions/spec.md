## ADDED Requirements

### Requirement: 固定全部工程入口
系统 SHALL 在 TabBar 右侧固定动作区提供全部工程/Dashboard 入口，并使用明确图标表示该入口。

#### Scenario: 右侧显示全部工程入口
- **WHEN** 用户查看 TabBar 右侧固定动作区
- **THEN** 系统显示一个用于打开全部工程/Dashboard 的图标按钮
- **THEN** 该按钮与统计、通知等固定动作同组展示

#### Scenario: 全部工程入口使用明确图标
- **WHEN** 用户查看全部工程入口
- **THEN** 按钮使用项目、文件夹、首页或 dashboard 语义的 lucide 图标
- **THEN** 按钮不再仅用 `Plus` 图标表达该入口

#### Scenario: 全部工程入口有明确提示
- **WHEN** 用户 hover 或聚焦全部工程入口
- **THEN** 按钮提示文本说明它会打开全部工程或 Dashboard

### Requirement: 全部工程入口复用 Dashboard tab
系统 SHALL 让固定全部工程入口优先聚焦已有 dashboard tab，避免重复创建多个首页 tab。

#### Scenario: 已有 Dashboard tab 时聚焦
- **WHEN** 用户点击全部工程入口且已有 dashboard tab 打开
- **THEN** 系统聚焦已有 dashboard tab
- **THEN** 不创建新的 dashboard tab

#### Scenario: 没有 Dashboard tab 时创建
- **WHEN** 用户点击全部工程入口且当前没有 dashboard tab
- **THEN** 系统创建并激活一个 dashboard tab

### Requirement: 固定动作入口不回归
系统 SHALL 保持统计、通知和更多菜单等现有固定动作入口可用。

#### Scenario: 统计入口仍可打开
- **WHEN** 用户查看 TabBar 右侧固定动作区
- **THEN** 统计入口继续显示统计图标
- **THEN** 点击统计入口仍打开或聚焦 stats tab

#### Scenario: 通知和更多菜单保留
- **WHEN** 用户查看 TabBar 右侧固定动作区
- **THEN** 通知入口和更多菜单仍保持可见和可用
