## ADDED Requirements

### Requirement: Delegated services accept dynamic projectsDir
`SubagentLocator`, `SessionSearcher`, `WorktreeGrouper`, and `ProjectPathResolver` SHALL accept an optional `projectsDir` parameter on their public methods. When provided, the service SHALL use the given `projectsDir` instead of the constructor-injected path. When omitted, the service SHALL use the constructor-injected path as a backward-compatible default.

#### Scenario: SubagentLocator uses dynamic path for CodeAgent
- **WHEN** `SubagentLocator.locateSubagents(projectId, sessionId, cliType)` is called with `cliType='codeagent'`
- **THEN** the locator SHALL search for subagent files in the CodeAgent projects directory resolved from the provider registry

#### Scenario: SessionSearcher uses dynamic path for CodeAgent
- **WHEN** `SessionSearcher.search(projectId, query, cliType)` is called with `cliType='codeagent'`
- **THEN** the searcher SHALL scan session files in the CodeAgent projects directory

#### Scenario: WorktreeGrouper uses dynamic path for CodeAgent
- **WHEN** `WorktreeGrouper.groupByRepository(cliType)` is called with `cliType='codeagent'`
- **THEN** the grouper SHALL group projects from the CodeAgent projects directory

#### Scenario: Backward compatibility when no cliType provided
- **WHEN** any delegated service method is called without a cliType or projectsDir override
- **THEN** the service SHALL use the constructor-injected `projectsDir` exactly as before

### Requirement: Path encoding validation is cliType-aware
`isValidEncodedPath()`, `extractProjectName()`, and `extractBaseDir()` in `pathDecoder.ts` SHALL accept an optional `cliType` parameter. For `claude-code` (default), the existing dash-encoding validation and decoding SHALL be used. For `codeagent`, the CodeAgent provider's `decodePath()` SHALL be used for decoding, and validation SHALL accept any directory name that is non-empty and does not contain path separators.

#### Scenario: Claude Code encoded path validated correctly
- **WHEN** `isValidEncodedPath('-Users-name-project')` is called with no cliType or `cliType='claude-code'`
- **THEN** it SHALL return `true`

#### Scenario: CodeAgent encoded path validated correctly
- **WHEN** `isValidEncodedPath('-Users-name-project', 'codeagent')` is called
- **THEN** it SHALL return `true` even if the path includes a hash suffix (e.g., `-Users-name-very-long-truncated-abc123`)

#### Scenario: Extract project name for CodeAgent path
- **WHEN** `extractProjectName('-Users-name-project', 'codeagent')` is called
- **THEN** it SHALL return the decoded project name using CodeAgent's `decodePath()` logic

#### Scenario: Extract base dir for CodeAgent path
- **WHEN** `extractBaseDir('-Users-name-project', 'codeagent')` is called
- **THEN** it SHALL return the decoded directory path using CodeAgent's `decodePath()` logic

### Requirement: ProjectScanner passes resolved paths to delegated services
When `ProjectScanner` methods receive a `cliType` different from the instance default, they SHALL pass the resolved `effectiveProjectsDir` to all delegated service calls instead of the fixed `this.projectsDir`.

#### Scenario: scan() with codeagent passes resolved path to scanProject
- **WHEN** `projectScanner.scan('codeagent')` is called
- **THEN** `scanProject()` SHALL receive the CodeAgent projects directory and use it for directory listing and session scanning

#### Scenario: listSessions() with codeagent uses CodeAgent paths
- **WHEN** `projectScanner.listSessions(projectId, 'codeagent')` is called
- **THEN** session files SHALL be read from the CodeAgent projects directory

#### Scenario: scanWithWorktreeGrouping() with codeagent
- **WHEN** `projectScanner.scanWithWorktreeGrouping('codeagent')` is called
- **THEN** `WorktreeGrouper` SHALL receive the CodeAgent projects directory

### Requirement: HttpAPIClient passes cliType on all API methods
`HttpAPIClient` SHALL accept an optional `cliType` parameter on `getProjects()`, `getSessions()`, `getSessionsPaginated()`, `getRepositoryGroups()`, `getWorktreeSessions()`, `searchSessions()`, `searchAllProjects()`, `findSessionById()`, `findSessionsByPartialId()`, `getSessionDetail()`, `getSessionMetrics()`, `getWaterfallData()`, `getSubagentDetail()`, and `getSessionsByIds()`. When provided, `cliType` SHALL be appended as a query parameter to the HTTP request.

#### Scenario: getProjects with cliType
- **WHEN** `api.getProjects('codeagent')` is called via HttpAPIClient
- **THEN** the request SHALL be sent to `/api/projects?cliType=codeagent`

#### Scenario: getSessions with cliType
- **WHEN** `api.getSessions(projectId, 'codeagent')` is called via HttpAPIClient
- **THEN** the request SHALL include `cliType=codeagent` as a query parameter

#### Scenario: No cliType defaults to claude-code
- **WHEN** `api.getProjects()` is called without cliType
- **THEN** the request SHALL be sent to `/api/projects` with no cliType query parameter (server defaults to claude-code)

### Requirement: contextSlice passes selectedCliType on API calls
When `contextSlice` calls `api.getProjects()` or `api.getRepositoryGroups()` during context switching, it SHALL pass the current `selectedCliType` from the store.

#### Scenario: Context switch with CodeAgent selected
- **WHEN** a context switch occurs while `selectedCliType` is `'codeagent'`
- **THEN** `api.getProjects('codeagent')` and `api.getRepositoryGroups('codeagent')` SHALL be called

### Requirement: Cache invalidation on provider switch
When `setSelectedCliType()` switches to a different provider, the `DataCache` and `searchProjectCache` in `ProjectScanner` SHALL be cleared for the previous provider's data. Cache keys SHALL include the `cliType` prefix to prevent cross-provider cache collisions.

#### Scenario: Cache cleared on provider switch
- **WHEN** `setSelectedCliType('codeagent')` is called (switching from claude-code)
- **THEN** the session detail cache SHALL be invalidated so stale Claude Code data is not served for CodeAgent requests

#### Scenario: Cache keys include cliType
- **WHEN** a session detail is cached for CodeAgent
- **THEN** the cache key SHALL be `codeagent:{projectId}:{sessionId}` (not just `{projectId}:{sessionId}`)

#### Scenario: Concurrent provider caches coexist
- **WHEN** session detail is cached for both claude-code and codeagent providers
- **THEN** each cache entry SHALL be independent and not overwrite the other
