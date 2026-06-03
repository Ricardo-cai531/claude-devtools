## 1. Path Encoding — cliType-aware validation & decoding

- [x] 1.1 Add `cliType` optional parameter to `isValidEncodedPath()` in `pathDecoder.ts` — for `codeagent`, accept any non-empty name without path separators; for `claude-code` (default), keep existing regex
- [x] 1.2 Add `cliType` optional parameter to `extractProjectName()` — for `codeagent`, use CodeAgent provider's `decodePath()` then extract last segment; for `claude-code`, keep existing dash-split logic
- [x] 1.3 Add `cliType` optional parameter to `extractBaseDir()` — NOT NEEDED: extractBaseDir returns the raw encoded directory name for filesystem path construction, not a decoded path. No cliType dispatch needed.
- [x] 1.4 Update `ProjectScanner.scan()` to pass `effectiveCliType` to `isValidEncodedPath()` when filtering project directories

## 2. Delegated Services — dynamic projectsDir parameter

- [x] 2.1 Add `projectsDir` optional parameter to `SubagentLocator` public methods (`locateSubagents`, `findSubagentFiles`) — use override when provided, fall back to `this.projectsDir`
- [x] 2.2 Add `projectsDir` optional parameter to `SessionSearcher` public methods (`search`, `searchAll`) — use override when provided, fall back to `this.projectsDir`
- [x] 2.3 Add `projectsDir` optional parameter to `WorktreeGrouper` public methods (`groupByRepository`) — use override when provided, fall back to `this.projectsDir`
- [x] 2.4 Add `projectsDir` optional parameter to `ProjectPathResolver` public methods — use override when provided, fall back to `this.projectsDir`

## 3. ProjectScanner — pass resolved paths to delegated services

- [x] 3.1 Update `scan()` to pass `effectiveProjectsDir` to `scanProject()` and `isValidEncodedPath()` calls
- [x] 3.2 Update `scanProject()` to accept and use `effectiveProjectsDir` instead of `this.projectsDir` for directory listing and session file scanning
- [x] 3.3 Update `listSessions()`, `listSessionsPaginated()`, `findSessionById()`, `findSessionsByPartialId()` to pass resolved paths to `SubagentLocator` calls
- [x] 3.4 Update `scanWithWorktreeGrouping()` to pass `effectiveProjectsDir` to `WorktreeGrouper`
- [x] 3.5 Update `searchSessions()` and `searchAllProjects()` to pass `effectiveProjectsDir` to `SessionSearcher`
- [x] 3.6 Verify all remaining `this.projectsDir` references in public methods use `resolveProjectsDir()` or are explicitly instance-default-only

## 4. Cache — cliType-aware keys and invalidation

- [ ] 4.1 Update `DataCache.buildKey()` to accept optional `cliType` and include it as prefix in cache key (e.g., `codeagent:projectId:sessionId`)
- [ ] 4.2 Update all `DataCache.buildKey()` call sites in `sessions.ts` IPC handlers to pass `effectiveCliType`
- [ ] 4.3 Add `clearSearchCache()` method to `ProjectScanner` or expose `searchProjectCache` clearing
- [ ] 4.4 Add IPC handler or method to clear caches on provider switch (called from `setSelectedCliType` flow)

## 5. HttpAPIClient — cliType parameter on API methods

- [ ] 5.1 Add `cliType` optional parameter to `getProjects()`, `getSessions()`, `getSessionsPaginated()`, `getRepositoryGroups()`, `getWorktreeSessions()` in `HttpAPIClient`
- [ ] 5.2 Add `cliType` optional parameter to `searchSessions()`, `searchAllProjects()`, `findSessionById()`, `findSessionsByPartialId()` in `HttpAPIClient`
- [ ] 5.3 Add `cliType` optional parameter to `getSessionDetail()`, `getSessionMetrics()`, `getWaterfallData()`, `getSubagentDetail()`, `getSessionsByIds()` in `HttpAPIClient`
- [ ] 5.4 Update `ElectronAPI` type in `@shared/types` to include `cliType` parameters matching preload and HttpAPIClient signatures

## 6. Renderer store — cliType passthrough on context switches

- [ ] 6.1 Update `contextSlice` to read `selectedCliType` from store and pass it to `api.getProjects()` and `api.getRepositoryGroups()` calls during context switch
- [ ] 6.2 Verify `cliSlice.setSelectedCliType()` correctly resets state and triggers `fetchProjects()` with the new provider type
- [ ] 6.3 Add cache invalidation trigger in `setSelectedCliType()` flow — call new IPC method to clear main-process caches

## 7. Testing

- [ ] 7.1 Test `isValidEncodedPath()` with CodeAgent paths (with and without hash suffix)
- [ ] 7.2 Test `extractProjectName()` and `extractBaseDir()` with CodeAgent cliType
- [ ] 7.3 Test `ProjectScanner.scan('codeagent')` end-to-end with mock CodeAgent project directory
- [ ] 7.4 Test `DataCache.buildKey()` produces cliType-prefixed keys
- [ ] 7.5 Test `HttpAPIClient` includes `cliType` query parameter on API calls
- [ ] 7.6 Test `contextSlice` passes `selectedCliType` on API calls
