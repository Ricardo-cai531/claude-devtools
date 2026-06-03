# Design: HTTP cliType Passthrough

## Approach
Add a shared `extractCliType()` helper that reads `cliType` from Fastify request query parameters, validates it against `CliType`, and defaults to `DEFAULT_CLI_TYPE`. Use this helper in every HTTP route that calls a cliType-aware service method.

## Helper Function
```typescript
// In src/main/http/helpers.ts or inline in index.ts
import { DEFAULT_CLI_TYPE, type CliType } from '@shared/types';

function extractCliType(request: { query?: { cliType?: string } }): CliType {
  const raw = request.query?.cliType;
  if (raw === 'codeagent' || raw === 'claude-code') return raw;
  return DEFAULT_CLI_TYPE;
}
```

## Route Changes

### projects.ts
- `GET /api/projects` → `scan(extractCliType(request))`
- `GET /api/repository-groups` → `scanWithWorktreeGrouping(extractCliType(request))`
- `GET /api/worktrees/:id/sessions` → pass cliType to `listSessions()`

### sessions.ts
All session routes read `cliType` from query and pass to scanner methods:
- `GET /api/projects/:id/sessions` → `listSessions(id, cliType)`
- `GET /api/projects/:id/sessions/paginated` → `listSessionsPaginated(..., cliType)`
- `GET /api/projects/:id/sessions/:sessionId` → `getSessionDetail(..., cliType)`
- `GET /api/projects/:id/sessions/:sessionId/metrics` → `getSessionMetrics(..., cliType)`
- `GET /api/projects/:id/sessions/:sessionId/waterfall` → `getWaterfallData(..., cliType)`
- `GET /api/projects/:id/sessions/:sessionId/groups` → `getSessionGroups(..., cliType)`
- `POST /api/projects/:id/sessions-by-ids` → `getSessionsByIds(..., cliType)`

### search.ts
- `GET /api/projects/:id/search` → `searchSessions(..., cliType)`
- `GET /api/search` → `searchAllProjects(..., cliType)`
- `GET /api/sessions/:id/locate` → `findSessionById(..., cliType)`
- `GET /api/sessions/search-by-id/:fragment` → `findSessionsByPartialId(..., cliType)`

### subagents.ts
- `GET /api/projects/:id/sessions/:sessionId/subagents/:subagentId` → `getSubagentDetail(..., cliType)`

## No Changes Needed
- `config.ts` — no cliType-aware methods
- `events.ts` — SSE infrastructure, no data queries
- `memory.ts` — memory paths are not cliType-aware yet
- `notifications.ts` — notification paths are not cliType-aware
- `ssh.ts` — SSH context switching is separate from cliType
- `utility.ts` — shell operations, no data queries
- `validation.ts` — path validation, no scanner calls
- `updater.ts` — update checks, no data queries

## Fastify Schema
Routes need to declare `cliType` as an optional query string parameter in their TypeScript types so Fastify validates and types the request correctly.
