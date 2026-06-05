## 1. 浏览器运行时复现与审计

- [x] 1.1 在无 `window.electronAPI` 的浏览器/测试环境中复现首屏问题，记录 CLI selector、项目列表、root 配置和主题初始化的实际失败点。
- [x] 1.2 审计 renderer 启动链路：`api` adapter 选择、`api.config.get()`、主题 hook/store、provider fetch、project/repository 初始化顺序。
- [x] 1.3 审计 CLI selector 的挂载位置和条件渲染，确认是否被 Electron-only layout、设置项或 title bar 条件隐藏。
- [x] 1.4 审计当前 Web root 配置 UI，确认 `selectClaudeRootFolder`/`selectFolders` 是否只通过 `window.prompt` 触发，以及按钮是否在浏览器模式可见。

## 2. 主题与配置初始化

- [x] 2.1 修复浏览器模式配置加载，使 `api.config.get()` 失败时有可见错误或明确默认值，不阻断基础 UI。
- [x] 2.2 修复主题应用逻辑，确保 Web 模式按照 config 中的 `general.theme` 应用 light/dark/system，而不是固定黑色。
- [x] 2.3 增加主题/config focused tests，覆盖无 Electron preload 时 light theme 能生效、config 失败时基础布局仍显示。

## 3. CLI Provider Selector 可见与可用

- [x] 3.1 修复 CLI provider selector 在浏览器模式下的可见性，确保首屏或现有导航区域能看到 Claude Code / CodeAgent 切换入口。
- [x] 3.2 修复 provider 列表加载态、错误态和重试入口，避免 `/api/providers` 失败时 selector 消失。
- [x] 3.3 修复浏览器模式 provider 切换行为，确保切换后清理 provider scoped renderer/main caches，并刷新 projects、repository groups、sessions 和 stats stale 状态。
- [x] 3.4 增加 selector/store focused tests，覆盖无 `window.electronAPI` 时 provider 列表显示和切换 CodeAgent。

## 4. Web Root 配置与项目加载

- [x] 4.1 将浏览器模式 root 配置从不可见/不可用状态修到可操作：用户能输入服务端机器绝对路径、看到校验错误、确认保存。
- [x] 4.2 按当前 `selectedCliType` 保存 root：Claude Code 写 `general.claudeRootPath`，CodeAgent 写 `general.codeAgentRootPath`。
- [x] 4.3 保存 root 后清空当前 provider 相关缓存并刷新项目和 repository groups。
- [x] 4.4 修复项目列表空态：provider root 不存在、没有 `projects` 目录或扫描失败时显示配置提示和重试入口。
- [x] 4.5 增加 Web root 配置 focused tests，覆盖有效路径、无效路径、CodeAgent root 保存和保存后刷新。

## 5. Browser Smoke 与回归验证

- [x] 5.1 增加浏览器模式 smoke/source test，模拟没有 `window.electronAPI`，断言 HTTP adapter、主题、CLI selector、root 配置入口都可用。
- [x] 5.2 如可行，增加 Playwright 或组件截图验证浏览器首屏不空白、selector 可见、主题不是固定黑色。
- [x] 5.3 运行 `pnpm typecheck`。
- [x] 5.4 运行新增和相关 renderer/store/http focused tests。
- [x] 5.5 运行 `pnpm build`。
- [x] 5.6 运行 `pnpm audit:cac`，确认本变更没有新增未标记的 CAC 问题。
