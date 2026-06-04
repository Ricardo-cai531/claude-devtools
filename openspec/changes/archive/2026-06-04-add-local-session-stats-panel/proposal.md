## Why

当前用户需要逐个进入项目和会话，才能大致判断本地 Claude Code / CodeAgent 的使用情况。对于“最近用了多少会话、调用了多少工具、token 和费用趋势如何、哪个项目使用最多”这类问题，目前缺少一个集中统计入口。

新增本地统计面板后，用户可以像查看调用量仪表盘一样，直接按时间范围查看所有本地会话的汇总信息，不需要手动导出日志或查询 JSONL 文件。

## What Changes

- 新增本地会话统计能力，按当前选择的 CLI provider 聚合所有项目和会话。
- 在渲染层新增统计面板，按时间、项目、provider、模型、工具、会话状态展示汇总信息。
- 支持今天、最近 7 天、最近 30 天、自定义时间范围、全部时间等筛选方式。
- 展示会话数、消息数、token 用量、预估费用、工具调用数、子代理数量、活跃/进行中会话等核心指标。
- 明确适配 CodeAgent：统计数据必须读取 CodeAgent 自己的项目与 session 日志，不能混入 Claude Code 数据。
- 所有统计均在本地完成，不新增遥测、不上传、不进行外部网络汇报。

## Capabilities

### New Capabilities
- `local-session-stats`: 计算并展示 Claude Code 与 CodeAgent 的本地会话聚合统计。

### Modified Capabilities
- None.

## Impact

- 影响主进程 session 扫描/解析服务、共享 API 类型、preload/HTTP bridge、renderer store、导航/UI 组件和相关测试。
- 需要复用现有 CLI provider 隔离能力，确保 CodeAgent 与 Claude Code 的项目、会话、统计缓存相互独立。
- 可能新增聚合统计缓存，避免每次打开统计面板都重新解析所有 session 日志。
- 不改变现有 session 日志格式；统计信息来自已经解析出来的 session 元数据、chunks、metrics、工具调用和子代理信息。
