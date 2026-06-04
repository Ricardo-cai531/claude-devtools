## 1. Shared Helper

- [x] 1.1 Create `extractCliType(request)` helper in `src/main/http/` — reads `cliType` from `request.query`, validates against known types, defaults to `DEFAULT_CLI_TYPE`

## 2. projects.ts — cliType passthrough

- [x] 2.1 `GET /api/projects` — pass `extractCliType(request)` to `scan()`
- [x] 2.2 `GET /api/repository-groups` — pass `extractCliType(request)` to `scanWithWorktreeGrouping()`
- [x] 2.3 `GET /api/worktrees/:id/sessions` — pass `extractCliType(request)` to session listing

## 3. sessions.ts — cliType passthrough

- [x] 3.1 `GET /api/projects/:id/sessions` — pass cliType to `listSessions()`
- [x] 3.2 `GET /api/projects/:id/sessions/paginated` — pass cliType to `listSessionsPaginated()`
- [x] 3.3 `GET /api/projects/:id/sessions/:sessionId` — pass cliType to `getSessionDetail()`
- [x] 3.4 `GET /api/projects/:id/sessions/:sessionId/metrics` — pass cliType to `getSessionMetrics()`
- [x] 3.5 `GET /api/projects/:id/sessions/:sessionId/waterfall` — pass cliType to `getWaterfallData()`
- [x] 3.6 `GET /api/projects/:id/sessions/:sessionId/groups` — pass cliType to `getSessionGroups()`
- [x] 3.7 `POST /api/projects/:id/sessions-by-ids` — pass cliType to `getSessionsByIds()`

## 4. search.ts — cliType passthrough

- [x] 4.1 `GET /api/projects/:id/search` — pass cliType to `searchSessions()`
- [x] 4.2 `GET /api/search` — pass cliType to `searchAllProjects()`
- [x] 4.3 `GET /api/sessions/:id/locate` — pass cliType to `findSessionById()`
- [x] 4.4 `GET /api/sessions/search-by-id/:fragment` — pass cliType to `findSessionsByPartialId()`

## 5. subagents.ts — cliType passthrough

- [x] 5.1 `GET /api/projects/:id/sessions/:sessionId/subagents/:subagentId` — pass cliType to `getSubagentDetail()`

## 6. Testing

- [x] 6.1 Test `extractCliType()` helper with valid, invalid, and missing cliType values
- [x] 6.2 Test `GET /api/projects?cliType=codeagent` returns CodeAgent projects
