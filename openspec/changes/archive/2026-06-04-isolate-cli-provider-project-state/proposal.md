## Why

Switching the selected CLI provider to CodeAgent can still show Claude Code projects and conversations. This breaks the expectation that each provider has its own project namespace and makes the CodeAgent view look like it is reading the wrong data source.

## What Changes

- Isolate project, repository, session, search, and tab restoration state by CLI provider.
- Ensure every project/session lookup uses the active `cliType` instead of falling back to the global default provider.
- Scope renderer snapshots and main-process caches so Claude Code and CodeAgent data cannot be reused across provider switches.
- Add tests for provider switching, cache isolation, and CodeAgent project/session lookup paths.

## Capabilities

### New Capabilities
- `cli-provider-project-isolation`: Ensures each CLI provider displays and resolves only its own projects, sessions, searches, and restored UI state.

### Modified Capabilities
- None.

## Impact

- Affected renderer state: CLI selection, context snapshots, project/session slices, tabs, and command palette search.
- Affected main-process services: project scanning, session lookup, repository grouping, search cache, path helpers, subagent/todo lookup, and HTTP/IPC `cliType` passthrough.
- Affected storage: IndexedDB context snapshot keys need provider-aware namespacing or metadata validation.
- No new dependencies expected.
