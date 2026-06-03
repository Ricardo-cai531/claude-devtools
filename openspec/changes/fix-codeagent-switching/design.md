## Context

The multi-cli-support feature added `CliProvider`, `ProviderRegistry`, and `cliType` parameters throughout the IPC chain. However, the switching flow is broken at multiple layers:

1. **Delegated services are hardcoded**: `ProjectScanner` constructs `SubagentLocator`, `SessionSearcher`, `WorktreeGrouper`, and `ProjectPathResolver` with the fixed `this.projectsDir` at construction time. When `scan(cliType='codeagent')` resolves a different `effectiveProjectsDir`, the delegated services still operate on the Claude Code path.

2. **Path encoding mismatch**: `isValidEncodedPath()`, `extractProjectName()`, `extractBaseDir()` in `pathDecoder.ts` assume Claude Code's dash-encoding scheme (e.g., `-Users-name-project`). CodeAgent uses `sanitizePath()` which has a 200-char truncation+hash suffix that doesn't match the `isValidEncodedPath` regex, so CodeAgent project directories are silently filtered out during scan.

3. **HttpAPIClient omits cliType**: The browser-mode API client doesn't accept or pass `cliType` on any method, making switching impossible in standalone mode.

4. **contextSlice omits cliType**: During context switch (local↔SSH), `api.getProjects()` is called without the current `selectedCliType`, so it defaults to Claude Code.

5. **No re-scan on provider switch**: `setSelectedCliType()` resets state and calls `fetchProjects()`, but the app doesn't invalidate caches or re-scan if the user changes the base directory via Settings while a non-default provider is active.

## Goals / Non-Goals

**Goals:**
- Make CodeAgent switching work end-to-end: UI switch → correct project directory → correct sessions displayed
- Make path encoding/decoding cliType-aware so CodeAgent's `sanitizePath()` directories are recognized during scan
- Ensure all API paths (Electron IPC + HTTP) correctly propagate cliType
- Trigger re-scan when provider or base directory changes

**Non-Goals:**
- Adding new CLI providers beyond claude-code and codeagent
- Changing the ProviderRegistry architecture
- Refactoring the SubagentLocator to support CodeAgent's `.meta.json` format (already done in prior change)
- Supporting mixed-provider views (showing projects from multiple providers simultaneously)

## Decisions

### Decision 1: Dynamic path resolution in delegated services via parameter passing

**Choice**: Add `projectsDir` parameter to delegated service methods rather than creating new instances per call.

**Rationale**: Creating new `SubagentLocator`/`SessionSearcher`/`WorktreeGrouper`/`ProjectPathResolver` instances on every call would be wasteful (allocation + constructor work). These services are stateless helpers — passing the resolved `projectsDir` as a parameter is simpler and has zero overhead.

**Alternative considered**: Store a `Map<CliType, ServiceInstance>` — rejected because these services hold no per-provider state, just the `projectsDir` string. A map would add complexity with no benefit.

### Decision 2: cliType-aware path encoding via ProviderRegistry

**Choice**: Make `isValidEncodedPath()`, `extractProjectName()`, `extractBaseDir()` accept an optional `cliType` parameter. When `codeagent`, use the CodeAgent provider's `decodePath()` for decoding and a more permissive validation (check directory exists rather than regex match). When `claude-code`, use the existing dash-encoding logic.

**Rationale**: The current `isValidEncodedPath()` regex (`/^-/` or `/^[a-zA-Z0-9]/`) only recognizes Claude Code's encoding. CodeAgent's `sanitizePath()` produces paths with a leading dash for simple paths but adds a hash suffix for long paths, which may not match the regex. Rather than making the regex more complex, delegate validation to the provider when available.

**Alternative considered**: Single universal regex that matches both encodings — rejected because CodeAgent paths with hash suffixes have unpredictable patterns, and the regex would become fragile.

### Decision 3: HttpAPIClient cliType via query parameter

**Choice**: Add `cliType` as a query parameter to HTTP API endpoints (e.g., `/api/projects?cliType=codeagent`).

**Rationale**: Simple, RESTful, and consistent with how other optional parameters are passed. The HTTP server handlers already extract `cliType` from query params for some endpoints — we just need to ensure all endpoints support it.

**Alternative considered**: `cliType` as a header — rejected because it's a filter parameter, not auth context, and query params are more discoverable.

### Decision 4: Re-scan on provider switch via cliSlice

**Choice**: In `setSelectedCliType()`, after resetting state, call `fetchProjects()` which reads `selectedCliType` from the store. The `fetchProjects` in `projectSlice` already passes `selectedCliType` to the API. Also clear the `DataCache` and `searchProjectCache` on provider switch.

**Rationale**: The existing flow (`setSelectedCliType` → reset → `fetchProjects` → `api.getProjects(cliType)`) is correct in structure. The bug is that the main-process side ignores the cliType. Fixing the main-process side (Decisions 1-2) makes this flow work correctly. Cache invalidation ensures stale data doesn't leak.

## Risks / Trade-offs

- **[Risk] CodeAgent path decoding is lossy**: CodeAgent's `sanitizePath()` replaces all non-alphanumeric chars with dashes, making it impossible to distinguish original dashes from path separators. → **Mitigation**: This is a known limitation of CodeAgent's encoding. The app already handles this gracefully by using `cwd` extraction from JSONL content as a fallback for display names.

- **[Risk] Permissive validation may accept non-project directories**: Relaxing `isValidEncodedPath()` for CodeAgent could let random directories through. → **Mitigation**: For CodeAgent, validate by checking the directory contains `.jsonl` session files (already done in `scanProject`), not just by name pattern.

- **[Risk] Cache staleness across provider switches**: `DataCache` entries keyed by `projectId/sessionId` may collide if both providers have a project with the same encoded name. → **Mitigation**: Include `cliType` in cache keys (e.g., `codeagent:projectId:sessionId`). Clear cache on provider switch as a safety net.
