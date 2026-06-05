## Context

应用当前同时存在 Electron IPC API 与浏览器模式的 `HttpAPIClient`。Renderer 通过 `src/renderer/api/index.ts` 在有 `window.electronAPI` 时走 preload IPC，在端口/浏览器访问时回退到 HTTP API。

现状的问题是 HTTP API 并没有完整覆盖 renderer 所需能力：`HttpAPIClient.getProviders()` 调用 `/api/providers`，但主进程 HTTP 路由没有注册该接口；`clearProviderCaches()` 同样缺少 HTTP route；`config.selectFolders()` 和 `config.selectClaudeRootFolder()` 在浏览器模式直接返回空数组/null。用户通过端口进入时，CLI 下拉、数据目录选择和数据加载链路因此会出现报错或无数据。

初步审计还发现几类用户未直接提到、但 Web 模式同样可能出问题的接口：

- `cliSlice` 直接调用 `window.electronAPI.getProviders()` 和 `window.electronAPI.clearProviderCaches()`，绕过了 `api` fallback，浏览器模式下会因为没有 preload bridge 而失败。
- `HttpAPIClient.context.list/getActive/switch` 调用 `/api/contexts`、`/api/contexts/active`、`/api/contexts/switch`，但当前 HTTP route registration 中没有 context routes。
- `HttpAPIClient.config.getClaudeRootInfo()` 只从 config 拼 fallback path，不执行主进程侧真实路径解析；`findWslClaudeRoots()` 是 no-op，Web 设置页可能展示不完整或误导的信息。
- `openPath`、`openInEditor`、updater、HTTP server start/stop、memory open-in 等桌面能力在 Web 模式下只能降级，UI 需要禁用或显示说明，否则用户会以为操作失败。
- `CustomTitleBar`、settings relaunch 这类直接访问 `window.electronAPI` 的调用虽然有 optional chaining，但仍应纳入 Web 模式 UI 审计，避免显示不可用控件。

## Goals / Non-Goals

**Goals:**

- 浏览器端口访问时可以正常获取 CLI provider 列表，并切换 Claude Code / CodeAgent。
- Web 模式下项目、会话、详情、搜索、统计等数据请求继续通过 HTTP API，并携带当前 `cliType`。
- Web 模式提供可用的数据目录配置方式：用户手动输入服务端本机可访问路径，后端校验路径并保存配置。
- Web 模式补齐 context HTTP API 或提供 local-only 安全降级，确保启动初始化不报错。
- Renderer 业务代码不再直接依赖 `window.electronAPI`，除统一 API adapter 和明确 Electron-only shell 外均通过 `api` 访问。
- 对所有 Electron-only 能力建立 Web 模式降级策略：可用、禁用、no-op 或显示说明，不允许静默失败导致用户误判。
- Electron 桌面模式继续使用原生文件夹选择，不回退到手动输入流程。
- API 缺失、路径不可访问、目录不符合预期时显示可理解的错误态，而不是空白页面或静默空数据。

**Non-Goals:**

- 不把浏览器变成远程文件浏览器，不提供任意目录枚举或服务端文件树浏览。
- 不在浏览器里直接访问用户本机文件系统；所有数据仍由本地 HTTP 服务读取。
- 不改变 session JSONL 解析、CodeAgent adapter、统计聚合算法本身。
- 不开放无需本地服务的纯静态部署模式。

## Decisions

1. 补齐 HTTP route，而不是在 renderer 里绕过 provider/配置能力。

   Renderer 已经抽象了 `ElectronAPI`，浏览器模式应实现同一 contract。缺失能力应优先在 HTTP server 中补齐，使 Electron IPC 与 HTTP API 行为一致。Provider 列表应通过 `/api/providers` 返回 `providerRegistry.getProviderInfos()`，缓存清理应通过 `/api/clear-provider-caches` 触发与 IPC 同等的缓存失效逻辑。

2. 先做 API parity audit，再修单点接口。

   只修 `/api/providers` 和目录选择会留下新的 Web 崩点。实现时应以 `ElectronAPI` interface 为清单，对照 `HttpAPIClient` 方法和 `src/main/http` route 表，逐项标记为 supported、degraded、no-op with UI disabled 或 missing。任何 renderer 业务代码直接访问 `window.electronAPI` 的地方都要改用 `api`，除非它是 title bar/window control 这类明确 Electron-only UI。

3. Web 端目录选择采用“手动路径输入 + 后端校验 + 保存配置”。

   浏览器无法使用 Electron native dialog，也不能可靠地从 `<input type="file">` 获取服务端可读绝对目录。实现应在 Web 模式下隐藏或替换原生选择按钮，提供路径输入框。后端提供校验接口确认路径存在、是目录、并可识别为 Claude/CodeAgent root 或项目根路径；通过现有 config update 保存。

4. Context API 应有 HTTP 等价入口。

   Renderer 启动时会初始化 context system。Web 模式应支持 `GET /api/contexts`、`GET /api/contexts/active`、`POST /api/contexts/switch`，复用 `ServiceContextRegistry`。如果某些 remote/SSH context 功能暂不完整，也应至少返回 local context 并在 switch 失败时返回 typed error。

5. 保持 `cliType` 为所有 provider 相关 HTTP 请求的显式参数。

   项目、repository groups、worktree sessions、session detail、搜索、subagent、统计等 HTTP 请求必须继续接收并使用 `cliType`。Web 端 provider 切换后应清理 provider scoped caches，并重新加载当前 provider 的项目列表，避免使用默认 Claude Code 数据。

6. Web 模式错误要在 UI 层可见。

   当 `/api/providers`、配置读取、项目扫描或路径校验失败时，store 应保留错误信息，界面展示可恢复提示。对于未配置或目录不存在的 provider，应显示“未找到该 provider 的本地数据目录/请配置路径”一类空态，而不是看起来像加载成功但无数据。

7. HTTP API 不增加目录枚举能力。

   手动路径输入会降低便利性，但避免通过 Web 端暴露服务端文件系统浏览能力。后续如要增加安全的目录浏览，需要单独设计访问控制和根目录限制。

## Risks / Trade-offs

- [Risk] 用户在浏览器端输入的是浏览器所在机器路径，而服务端运行在另一台机器时会不可用 → Mitigation: UI 文案明确“路径必须是运行 Claude DevTools 服务的机器上的路径”，后端返回可理解错误。
- [Risk] 手动路径输入体验不如原生目录选择 → Mitigation: Electron 模式保留原生选择；Web 模式提供默认路径、校验按钮和识别结果。
- [Risk] HTTP route 与 IPC 行为再次漂移 → Mitigation: 为 provider 列表、缓存清理、路径配置和 `cliType` 透传增加 focused tests。
- [Risk] 修完已知接口后仍有 Web-only 崩点 → Mitigation: 增加 API parity source test，检查 `HttpAPIClient` 使用的 routes 在 HTTP 层存在，检查 renderer 业务代码不直接访问 `window.electronAPI`。
- [Risk] 暴露本地 HTTP API 带来安全边界问题 → Mitigation: 默认仍面向本机/可信网络；不新增文件枚举；所有路径写入走现有 config validation 和后端校验。

## Migration Plan

1. 建立 API parity 清单：`ElectronAPI`、`HttpAPIClient`、HTTP routes、renderer direct `window.electronAPI` 调用点。
2. 增加 HTTP provider routes：`GET /api/providers`、`POST /api/clear-provider-caches`，并复用现有 provider registry 和缓存清理逻辑。
3. 增加 HTTP context routes：list/getActive/switch，复用 `ServiceContextRegistry`。
4. 增加或补齐 Web root 配置 routes：获取 root info、校验 root path、保存 Claude/CodeAgent root path。
5. 调整 `cliSlice` 和其他业务调用点使用统一 `api` adapter。
6. 调整 `HttpAPIClient.config.selectFolders/selectClaudeRootFolder` 或新增 Web 专用 API，使 renderer 能触发路径输入流程而不是收到空值。
7. 调整设置页/provider 选择 UI：Electron 模式显示 native picker；Web 模式显示手动路径输入、校验和保存状态。
8. 对 openPath/openInEditor/updater/httpServer/windowControls/memory open-in 等 Electron-only 能力设置禁用态或说明。
9. 增加 HTTP route tests、renderer API tests、store/provider focused tests、API parity source tests。
10. 运行 `pnpm typecheck`、相关 tests，必要时运行 `pnpm build`。

## Open Questions

- 是否需要分别配置 Claude Code root 和 CodeAgent root，还是只复用各 provider 当前默认路径并允许覆盖？
- Web 端是否需要允许配置多个项目 scope 文件夹，还是首版只处理 provider root 路径？
- HTTP server 在非 localhost 暴露时是否需要额外鉴权或访问提示？本变更只补齐本地端口访问能力，不新增鉴权系统。
