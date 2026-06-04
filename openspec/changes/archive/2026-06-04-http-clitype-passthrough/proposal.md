# Proposal: HTTP cliType Passthrough

## Problem
When switching to CodeAgent in the UI, the home page still shows Claude Code projects. The renderer communicates via HTTP (not IPC), but the HTTP server routes in `src/main/http/` completely ignore the `cliType` query parameter. They call `projectScanner.scan()` and other service methods without passing `cliType`, so they always default to the `claude-code` instance type.

## Root Cause
- `HttpAPIClient.withCliType()` correctly appends `?cliType=codeagent` to HTTP requests
- HTTP routes in `src/main/http/` never read `cliType` from the query string
- All calls like `services.projectScanner.scan()` omit the `cliType` parameter

## Solution
Read `cliType` from request query parameters in every HTTP route that maps to a cliType-aware service method, and pass it through to those methods.

## Impact
- `src/main/http/projects.ts` — scan(), scanWithWorktreeGrouping()
- `src/main/http/sessions.ts` — all session listing/detail methods
- `src/main/http/search.ts` — searchSessions(), searchAllProjects(), findSessionById(), findSessionsByPartialId()
- `src/main/http/subagents.ts` — getSubagentDetail()
- `src/main/http/index.ts` — HttpServices type may need cliType-aware service access
