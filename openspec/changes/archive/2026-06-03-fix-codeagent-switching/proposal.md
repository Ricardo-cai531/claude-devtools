## Why

Switching to CodeAgent in the UI still loads Claude Code's project directory and sessions. Even after manually changing the directory path, no re-scan is triggered. The multi-CLI switching feature is non-functional end-to-end.

## What Changes

- Fix `ProjectScanner` delegated services (`SubagentLocator`, `SessionSearcher`, `WorktreeGrouper`, `ProjectPathResolver`) to be cliType-aware — they currently use the fixed `this.projectsDir` set at construction time and ignore the dynamic `cliType` override passed to public methods
- Fix path encoding/decoding to be cliType-aware — `isValidEncodedPath()`, `extractProjectName()`, `extractBaseDir()` in `pathDecoder.ts` use Claude Code's dash-encoding and reject CodeAgent's `sanitizePath()` format, causing CodeAgent project directories to be filtered out during scan
- Fix `HttpAPIClient` to accept and pass `cliType` on all relevant API methods (`getProjects`, `getSessions`, `getSessionsPaginated`, `getRepositoryGroups`, etc.) — currently these signatures omit `cliType`, breaking the feature in browser/standalone mode
- Fix `contextSlice` to pass `selectedCliType` when calling `api.getProjects()` and `api.getRepositoryGroups()` during context switches
- Add re-scan trigger when base directory changes — after switching providers or updating the claude root path via Settings, the app must re-scan using the new provider's paths

## Capabilities

### New Capabilities
- `cli-aware-scanning`: End-to-end cliType-awareness in ProjectScanner's delegated services, path encoding/decoding, and API client so that switching providers correctly scans the corresponding provider's project directory

### Modified Capabilities

## Impact

- `src/main/services/discovery/ProjectScanner.ts` — delegated services need cliType parameter or dynamic path resolution
- `src/main/utils/pathDecoder.ts` — encoding/decoding functions need cliType parameter
- `src/main/services/discovery/SubagentLocator.ts` — must support CodeAgent's `.meta.json` subagent resolution with dynamic paths
- `src/main/services/discovery/SessionSearcher.ts` — must accept dynamic projectsDir
- `src/main/services/discovery/WorktreeGrouper.ts` — must accept dynamic projectsDir
- `src/main/services/discovery/ProjectPathResolver.ts` — must accept dynamic projectsDir
- `src/renderer/api/httpClient.ts` — add cliType parameters to API methods
- `src/renderer/store/slices/contextSlice.ts` — pass cliType on API calls
- `src/renderer/store/slices/cliSlice.ts` — trigger re-scan after provider switch
- `src/shared/types/api.ts` — update ElectronAPI type signatures
