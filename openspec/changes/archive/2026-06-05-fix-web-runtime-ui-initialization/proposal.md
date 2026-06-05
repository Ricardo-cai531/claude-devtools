## Why

用户通过浏览器端口访问时，虽然上一轮补齐了一批 HTTP API，但实际 UI 仍然没有出现 Claude Code / CodeAgent 切换入口，项目列表识别不到数据目录，文件夹配置无法完成，主题也没有按配置初始化，说明问题不只在 route 缺失，而是在浏览器运行时的 UI 初始化、adapter 绑定、配置加载和 provider 数据刷新链路没有真正闭环。

这个变更需要以真实浏览器模式首屏可用为目标，补齐从页面启动到 CLI 切换、主题应用、root 配置、项目扫描和错误提示的端到端行为。

## What Changes

- 修复浏览器模式启动时应用配置和主题初始化，确保 `api.config.get()` 成功驱动主题，而不是固定黑色或停留默认态。
- 确保 CLI provider selector 在 Web 模式可见、可用，并能展示 Claude Code / CodeAgent 两个选项及加载错误。
- 修复 Web 模式 provider 切换后的数据加载链路：切换 CodeAgent 后项目、repository groups、sessions 和统计请求必须使用 `cliType=codeagent`。
- 修复 Web 模式 root 配置入口：不能依赖 Electron native dialog，必须提供可输入、校验、保存、刷新项目的 UI。
- 修复 Web 模式项目空态和错误态：当 provider root 不存在、没有 `projects` 目录或扫描失败时，显示可操作提示而不是空白。
- 建立浏览器模式 smoke/focused tests，覆盖无 `window.electronAPI` 时的首屏初始化、CLI selector、主题配置和 root 保存链路。
- 明确 Web 端“端口访问”与 Electron 桌面模式的 UI 差异，避免将桌面-only 控件暴露成可点击但无效。

## Capabilities

### New Capabilities

- `web-runtime-ui-initialization`: 定义浏览器端口访问模式下首屏 UI 初始化、主题加载、CLI selector 可见性、root 配置和项目空态的端到端行为。

### Modified Capabilities

- `cli-selector-ui`: 增加浏览器模式也必须显示并可操作 CLI provider selector 的要求。
- `cli-provider-registry`: 增加 Web runtime provider 列表加载失败时的可恢复错误和重试要求。
- `cli-provider-project-isolation`: 增加浏览器模式 provider 切换后所有数据视图刷新必须遵守当前 `cliType` 的要求。

## Impact

- 主要影响 renderer 启动和设置/UI 层：`src/renderer/api/*`、store slices、CLI selector 组件、settings general/root 配置、theme/app config 初始化、dashboard/projects 空态。
- 可能影响 main HTTP routes 的返回 shape 和错误码，但不应重新发明数据解析或 provider adapter。
- 需要增加 Web runtime focused tests，必要时使用 happy-dom 或组件级测试模拟无 `window.electronAPI` 的浏览器环境。
- 需要在现有 CAC 标识规则下修改 upstream 文件：新增文件使用 `-cac` 后缀，原文件增量使用 `// region CAC ... // endregion CAC`。
