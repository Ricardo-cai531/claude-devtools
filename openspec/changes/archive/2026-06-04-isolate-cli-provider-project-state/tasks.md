## 1. Main-Process Provider Resolution

- [x] 1.1 Replace `ProjectScanner` method defaults that use `DEFAULT_CLI_TYPE` with instance-scoped defaults where appropriate.
- [x] 1.2 Ensure `getProjectsDir`, `getTodosDir`, `getSession`, `getSessionWithOptions`, `resolveProjectPathForId`, `loadTodoData`, and path helpers use or pass through the effective `cliType`.
- [x] 1.3 Update subagent, todo, repository grouping, search, locate-by-id, and partial-id lookup paths so missing CodeAgent data returns empty results instead of falling back to Claude Code.
- [x] 1.4 Partition `searchProjectCache` by `CliType` and update cache clearing/invalidation behavior.

## 2. Renderer Provider Passthrough

- [x] 2.1 Pass `get().selectedCliType` to `api.getSessionDetail` in `fetchSessionDetail`.
- [x] 2.2 Pass the active provider to in-place session refresh, session metrics, waterfall, groups, subagent detail, session-by-ids, locate-by-id, partial-id search, global search, repository refresh, and paginated session loading call sites.
- [x] 2.3 Add generation or provider checks so stale responses from a previous provider switch cannot overwrite current provider state.
- [x] 2.4 Validate provider switch reset behavior for selected project, selected session, open tabs, pane layout, and active tab.

## 3. Snapshot and Cache Isolation

- [x] 3.1 Add `cliType` metadata to context snapshots and include `cliType` in snapshot storage keys.
- [x] 3.2 Update context snapshot save/load/delete/cleanup callers to use the selected provider namespace.
- [x] 3.3 Reject legacy or mismatched-provider snapshots and rebuild state from fresh provider data.
- [x] 3.4 Validate restored tabs against fresh projects and repository groups for the selected provider only.

## 4. Tests and Verification

- [x] 4.1 Add `ProjectScanner` tests with distinct Claude Code and CodeAgent project directories to verify scan, session lookup, and missing-directory behavior.
- [x] 4.2 Add tests for provider-scoped global search cache behavior.
- [x] 4.3 Add renderer store tests for switching providers and ensuring projects, sessions, details, and tabs do not leak across providers.
- [x] 4.4 Run `pnpm typecheck` and the focused relevant test suites; fix regressions.
