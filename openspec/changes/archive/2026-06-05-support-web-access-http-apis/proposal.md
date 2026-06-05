## Why

当前应用虽然已有 HTTP/browser 模式适配层，但通过端口在浏览器访问时仍有关键能力缺失：CLI provider 列表接口不存在，文件夹选择接口是空实现，部分依赖 Electron 原生对话框的设置流程在 Web 端无法完成，导致页面无数据、报错、无法选择 CLI 和本地数据目录。

这个变更需要补齐 Web 端可用的 HTTP API 与 renderer 降级交互，让同一套界面在 Electron 内和浏览器端口访问时都能加载本地会话数据、切换 Claude Code/CodeAgent，并配置可访问的数据目录。

## What Changes

- 增加 Web/browser 模式所需的 HTTP provider API，例如获取 CLI provider 列表、清理 provider 缓存。
- 增加一次 `ElectronAPI` 对 `HttpAPIClient`/HTTP routes 的覆盖审计，修复所有会导致 Web 模式 404、直接访问 `window.electronAPI` 或静默 no-op 的关键接口。
- 将 Web 端项目、会话、统计等数据加载统一走已有 HTTP API，并确保 `cliType` 参数贯穿 provider 切换后的请求。
- 为 Web 端文件夹选择提供非原生对话框替代方案：用户可手动输入本机服务端可访问路径，后端负责校验并保存配置。
- 补齐 Claude/CodeAgent root 目录信息与更新接口，使浏览器端可以配置数据来源，而不是返回空数组或 null。
- 补齐 context list/getActive/switch 的 HTTP routes，避免 Web 模式初始化 context 系统时报错。
- 修复 renderer 中仍直接使用 `window.electronAPI` 的调用点，让浏览器模式统一通过 `api` fallback。
- 明确 Web 模式下无法支持或不应支持的桌面能力，例如原生打开目录、打开配置文件、更新安装、HTTP server start/stop，并提供可理解的禁用态或 no-op 结果。
- 保持 Electron 模式继续使用原生文件夹选择，不改变桌面端现有交互。
- 增加错误态和测试，避免 Web 端 API 缺失时出现空白页面或不可理解的报错。

## Capabilities

### New Capabilities

- `web-access-http-api`: 定义浏览器端口访问模式下通过 HTTP API 获取 provider、项目、会话、统计与配置数据的行为。
- `web-folder-configuration`: 定义浏览器模式下无法打开原生目录选择器时的路径输入、校验、保存和提示行为。
- `web-api-parity`: 定义 Electron preload API、浏览器 HttpAPIClient 和主进程 HTTP routes 的覆盖审计与可接受降级行为。

### Modified Capabilities

- `cli-provider-registry`: 增加 HTTP/browser 模式下也能列出并切换 CLI provider 的要求。
- `cli-provider-project-isolation`: 增加浏览器模式下所有项目/会话/统计请求必须携带并遵守 `cliType` 的要求。

## Impact

- 主要影响 `src/main/http/*`、`src/renderer/api/httpClient.ts`、配置/设置相关 renderer 组件、provider 选择相关 store/UI。
- 需要新增或补齐 `/api/providers`、`/api/clear-provider-caches`、Web root 路径校验/保存等 HTTP 路由。
- 需要新增或补齐 `/api/contexts`、`/api/contexts/active`、`/api/contexts/switch` 等 context HTTP 路由，或让 Web 模式明确本地-only 不报错。
- 需要调整 Web 模式下的 `selectFolders`、`selectClaudeRootFolder` 语义，避免继续返回空值造成无数据。
- 需要将 `src/renderer/store/slices/cliSlice.ts` 中直接访问 `window.electronAPI` 的调用改为统一 `api` adapter。
- 需要核对 settings、dashboard、context、memory、ssh、updater、httpServer、shell open 等 Electron-only 或 partially-supported 能力在 Web 模式下的 UI 表现。
- 需要 focused HTTP tests 和 renderer API tests 覆盖 provider 列表、`cliType` 透传、路径配置和错误态。
