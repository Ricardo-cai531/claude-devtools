## 1. API 覆盖审计

- [x] 1.1 建立 `ElectronAPI`、`HttpAPIClient`、`src/main/http` routes 的覆盖清单，标记 supported/degraded/no-op/missing。
- [x] 1.2 审计 renderer 业务代码中的直接 `window.electronAPI` 调用，区分必须改为 `api` adapter 的调用和明确 Electron-only UI。
- [x] 1.3 增加 API parity/source focused tests，覆盖关键 HTTP endpoint 不缺失、renderer provider 逻辑不直连 preload。

## 2. HTTP provider API

- [x] 2.1 增加 `/api/providers` HTTP route，返回 `ProviderRegistry` 中已注册 provider 的 id 和 displayName。
- [x] 2.2 增加 `/api/clear-provider-caches` HTTP route，复用 Electron IPC 的 provider cache 清理语义。
- [x] 2.3 确认 HTTP route registration 覆盖 provider routes，浏览器模式 `HttpAPIClient.getProviders()` 不再 404。
- [x] 2.4 将 `cliSlice` 中 `window.electronAPI.getProviders` 和 `window.electronAPI.clearProviderCaches` 改为统一 `api` adapter。
- [x] 2.5 为 provider routes 和 renderer provider fallback 增加 focused tests，覆盖 provider 列表和缓存清理成功响应。

## 3. HTTP context API

- [x] 3.1 增加 `/api/contexts` HTTP route，返回可用 local/SSH contexts。
- [x] 3.2 增加 `/api/contexts/active` HTTP route，返回当前 active context id。
- [x] 3.3 增加 `/api/contexts/switch` HTTP route，复用 `ServiceContextRegistry` 切换语义并返回 typed error。
- [x] 3.4 确认浏览器模式 context 初始化失败时不会阻止基础本地数据加载。
- [x] 3.5 为 context HTTP routes 增加 focused tests。

## 4. Web 数据加载与 cliType 透传

- [x] 4.1 审计 `HttpAPIClient` 的项目、会话、详情、搜索、子代理、统计请求，补齐缺失的 `cliType` 参数透传。
- [x] 4.2 确认 provider 切换后 renderer 会清理 provider 相关缓存并重新加载 repository groups/projects。
- [x] 4.3 修复浏览器模式下因 HTTP API 缺失导致的数据加载报错或空白状态。
- [x] 4.4 增加 renderer/api 或 store focused tests，覆盖 Web 模式 `cliType=codeagent` 请求路径。

## 5. Web 文件夹与 root 配置

- [x] 5.1 设计并实现 Web 模式路径输入替代流程，避免 `selectFolders` 和 `selectClaudeRootFolder` 返回空值造成静默失败。
- [x] 5.2 增加 HTTP 后端路径校验能力，确认路径存在、是目录，并返回 provider root 识别信息。
- [x] 5.3 支持通过 HTTP 保存 Claude Code root 和 CodeAgent root 配置，保存后清理缓存并刷新当前 provider 数据。
- [x] 5.4 补齐 Web 模式 root info 能力，避免 `getClaudeRootInfo` 只返回未解析 fallback path。
- [x] 5.5 明确 `findWslClaudeRoots` 在 Web 模式下的支持/降级策略，避免设置页误导。
- [x] 5.6 调整设置页/路径选择 UI：Electron 模式保留原生 picker，浏览器模式显示手动路径输入、校验和错误提示。
- [x] 5.7 为 Web 路径配置增加 focused tests，覆盖有效路径、无效路径和保存后刷新。

## 6. Electron-only 能力降级

- [x] 6.1 审计 `openPath`、`openInEditor`、`openExternal`、memory open-in、updater、httpServer controls、window controls 在 Web 模式下的 UI 表现。
- [x] 6.2 对不可支持的桌面能力隐藏、禁用或展示明确 unsupported 信息，避免用户点击后静默失败。
- [x] 6.3 确认 `openExternal` 在浏览器模式继续使用 `window.open`，外链点击不回归。
- [x] 6.4 为关键降级 UI 或 API 行为增加 focused tests。

## 7. Web 错误态与空态

- [x] 7.1 在 provider 列表加载失败时显示可恢复错误，而不是让 CLI 选择器不可用且无说明。
- [x] 7.2 在当前 provider 数据目录不存在或不可访问时显示 Web 配置提示空态。
- [x] 7.3 确认 SSE 连接失败不阻止基础 HTTP 数据加载。
- [x] 7.4 确认 context API 失败不会导致首页永久空白。

## 8. 验证

- [x] 8.1 运行 `pnpm typecheck`。
- [x] 8.2 运行新增和相关 HTTP/renderer focused tests。
- [x] 8.3 运行 `pnpm build`，确认浏览器模式 bundle 和 HTTP route imports 正常。
- [x] 8.4 如修改 CAC upstream 文件，运行 `pnpm audit:cac` 并确认没有新增未标记问题。
