# Spec: HTTP cliType Query Parameter

## Capability
HTTP server routes must read `cliType` from query parameters and pass it through to cliType-aware service methods.

## Behavior
- When `?cliType=codeagent` is present on any data route, the service methods receive `'codeagent'`
- When `cliType` is omitted or unrecognized, defaults to `'claude-code'`
- All project, session, search, and subagent routes support this parameter

## Routes Affected
| Route | Service Method | cliType Param |
|-------|---------------|---------------|
| `GET /api/projects` | `scan(cliType)` | Yes |
| `GET /api/repository-groups` | `scanWithWorktreeGrouping(cliType)` | Yes |
| `GET /api/worktrees/:id/sessions` | `listSessions(id, cliType)` | Yes |
| `GET /api/projects/:id/sessions` | `listSessions(id, cliType)` | Yes |
| `GET /api/projects/:id/sessions/paginated` | `listSessionsPaginated(..., cliType)` | Yes |
| `GET /api/projects/:id/sessions/:sid` | `getSessionDetail(..., cliType)` | Yes |
| `GET /api/projects/:id/sessions/:sid/metrics` | `getSessionMetrics(..., cliType)` | Yes |
| `GET /api/projects/:id/sessions/:sid/waterfall` | `getWaterfallData(..., cliType)` | Yes |
| `GET /api/projects/:id/sessions/:sid/groups` | `getSessionGroups(..., cliType)` | Yes |
| `POST /api/projects/:id/sessions-by-ids` | `getSessionsByIds(..., cliType)` | Yes |
| `GET /api/projects/:id/search` | `searchSessions(..., cliType)` | Yes |
| `GET /api/search` | `searchAllProjects(..., cliType)` | Yes |
| `GET /api/sessions/:id/locate` | `findSessionById(..., cliType)` | Yes |
| `GET /api/sessions/search-by-id/:frag` | `findSessionsByPartialId(..., cliType)` | Yes |
| `GET /api/projects/:id/sessions/:sid/subagents/:aid` | `getSubagentDetail(..., cliType)` | Yes |
