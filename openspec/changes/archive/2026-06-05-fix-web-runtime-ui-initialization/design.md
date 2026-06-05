## Context

上一轮 `support-web-access-http-apis` 已经补齐了若干 HTTP route 和 `HttpAPIClient` 方法，但用户在真实浏览器端口访问时仍然遇到核心 UI 不可用：页面没有 Claude Code / CodeAgent 切换入口，项目识别不到，文件夹无法切换，主题固定为黑色。这说明浏览器模式不只是 API parity 问题，还存在 renderer runtime 初始化链路没有走通的问题。

当前 renderer 通过 `src/renderer/api/index.ts` 在 Electron preload 与 HTTP client 之间切换。真实浏览器模式必须依赖 HTTP client 完成 app config、theme、provider list、root info、project scan 和错误态初始化。任何组件仍假设 Electron 环境、把 CLI selector 隐藏在 Electron-only 区域、或在 config 未加载时固定使用默认主题，都会让端口访问看起来“有页面但不可用”。

## Goals / Non-Goals

**Goals:**

- 浏览器模式首屏必须能加载应用配置并应用主题。
- 浏览器模式必须能看到并操作 CLI provider selector，至少包含 Claude Code 和 CodeAgent。
- 切换 CodeAgent 后，项目、repository groups、sessions、搜索和统计使用当前 `cliType`，并刷新 UI。
- 设置页必须在浏览器模式提供可输入的 root 路径配置，保存 Claude Code 和 CodeAgent 各自 root 后刷新项目数据。
- 当前 provider root 不存在、没有 `projects` 目录或扫描失败时，显示带操作入口的空态/错误态。
- 增加 focused/smoke tests，模拟没有 `window.electronAPI` 的浏览器环境。

**Non-Goals:**

- 不新增远程文件浏览器或目录枚举。
- 不改变 session JSONL 解析、统计聚合、CodeAgent entry 解析算法。
- 不把浏览器模式改造成独立静态部署；仍依赖本地/服务端 HTTP 进程。
- 不重新设计整个设置页，只修复 Web 模式下必要的可用链路。

## Decisions

1. 以浏览器 runtime smoke 为验收中心。

   之前 focused tests 主要验证 route 字符串和 API 方法存在，但真实问题发生在组件初始化和 store wiring。新增测试应模拟 `window.electronAPI` 缺失、HTTP API 返回 provider/config/projects 的情况，并断言 CLI selector、主题 class/style、root 配置入口和项目空态是否出现。

2. CLI selector 不得被 Electron-only UI 条件隐藏。

   Provider 切换是 Web 模式的核心入口。实现时应检查 selector 的挂载位置、可见条件、loading/error 状态和 store 初始化，确保在浏览器模式下同样显示。窗口控制、自启动、native title bar 等桌面能力可以隐藏，但 provider selector 不能跟着隐藏。

3. 主题初始化必须依赖统一 `api.config.get()`。

   浏览器模式没有 preload，但仍应通过 HTTP 获取 config。主题 hook/store 不能因为没有 Electron API 就停留默认黑色；HTTP config 失败时应显示错误或回退系统/默认主题，同时保留重试能力。

4. Root 配置按当前 provider 写入对应字段。

   Claude Code 使用 `general.claudeRootPath`，CodeAgent 使用 `general.codeAgentRootPath`。设置页应根据当前 `selectedCliType` 显示当前 provider 的 root 信息，并在保存后清空 provider-scoped caches、刷新项目和 repository groups。

5. 项目空态要区分“真的没有项目”和“配置不可访问”。

   如果 provider root 不存在或没有 `projects` 目录，Web UI 应提示用户在设置中输入服务端机器可访问路径。扫描失败应显示错误和重试，而不是只显示空列表。

6. 保持 HTTP route 与 UI 行为同时验证。

   route 存在不等于用户可用。测试组合应覆盖 main HTTP response、HttpAPIClient、store action 和关键组件渲染。对难以组件化的链路可先用 source/smoke test 锁定不再隐藏 Web 控件。

## Risks / Trade-offs

- [Risk] 真实浏览器访问和 Vitest/happy-dom 环境仍有差异。Mitigation: 优先测试 runtime 条件分支和 store/action，再补一个可选的 browser smoke 脚本或 Playwright 截图验证。
- [Risk] 设置页 root 输入用 `window.prompt` 体验较弱。Mitigation: 本变更至少保证可用；后续可单独改成内联输入表单。
- [Risk] CodeAgent root 配置字段加入后旧配置没有该字段。Mitigation: ConfigManager merge defaults 时填充 `codeAgentRootPath: null`，旧配置继续自动检测 `~/.cac`。
- [Risk] 修复 Web 模式时误伤 Electron 桌面行为。Mitigation: 保持 Electron native picker、窗口控制、启动项等条件渲染不变，并覆盖 Electron adapter 分支不回归。

## Migration Plan

1. 审计浏览器模式启动路径：`api` adapter、config/theme hook、provider fetch、project/repository store 初始化。
2. 修复 CLI selector 可见性和 provider fetch 错误态。
3. 修复主题配置加载和默认回退。
4. 修复 root 配置 UI 在 Web 模式下的输入、保存、刷新和 provider 分流。
5. 修复项目空态/错误态，提供跳转设置或重试入口。
6. 增加 focused/smoke tests 并运行 `pnpm typecheck`、相关 tests、`pnpm build`、`pnpm audit:cac`。
