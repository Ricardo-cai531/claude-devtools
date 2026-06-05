# cli-provider-project-isolation Specification

## Purpose
TBD - created by archiving change isolate-cli-provider-project-state. Update Purpose after archive.
## Requirements
### Requirement: Provider-scoped project discovery
The system SHALL list projects from the selected CLI provider's project directory only. Browser-mode project and repository-group requests MUST include the selected `cliType`, and the UI MUST show a provider-specific empty state when that provider's directory is unavailable.

#### Scenario: Switching from Claude Code to CodeAgent
- **WHEN** the user changes the selected CLI provider from `claude-code` to `codeagent`
- **THEN** the project list and repository groups are loaded from the CodeAgent provider directory
- **AND** Claude Code projects are not displayed unless they also exist in the CodeAgent provider directory

#### Scenario: Selected provider directory is missing
- **WHEN** the selected CLI provider's project directory does not exist
- **THEN** the system displays an empty project list for that provider
- **AND** the system MUST NOT fall back to another provider's project directory

#### Scenario: Browser loads CodeAgent projects
- **WHEN** the selected CLI provider is `codeagent` in browser mode
- **THEN** project and repository group HTTP requests include `cliType=codeagent`
- **AND** Claude Code projects are not returned unless they also exist under the CodeAgent provider directory

#### Scenario: Browser project discovery uses selected provider
- **WHEN** browser-mode renderer loads projects while `selectedCliType` is `codeagent`
- **THEN** the HTTP project and repository-group requests include `cliType=codeagent`
- **AND** returned projects are decoded and displayed as CodeAgent projects

#### Scenario: Browser project directory is unavailable
- **WHEN** browser-mode renderer receives an empty or failed project response for the selected provider because its directory is unavailable
- **THEN** the project area displays a provider-specific configuration prompt
- **AND** the system MUST NOT silently show Claude Code projects as fallback

### Requirement: Provider-scoped session resolution
The system SHALL resolve sessions, session details, metrics, waterfall data, conversation groups, subagents, and todo data using the selected CLI provider.

#### Scenario: Opening a CodeAgent session
- **WHEN** the selected CLI provider is `codeagent` and the user opens a session from a CodeAgent project
- **THEN** the session JSONL, metadata, parsed detail, subagents, and todos are resolved from the CodeAgent provider paths
- **AND** no Claude Code session file with the same project ID or session ID is used

#### Scenario: Refreshing a session after provider switch
- **WHEN** an in-place refresh is triggered after switching providers
- **THEN** the refresh request uses the provider that owns the active session
- **AND** a stale response from the previously selected provider MUST NOT overwrite the active provider's session detail

#### Scenario: Browser loads session detail after provider switch
- **WHEN** the user switches providers in browser mode and opens a session
- **THEN** session detail, metrics, groups, waterfall, subagent, and search HTTP requests use the active provider's `cliType`
- **AND** stale responses from the previously selected provider MUST NOT overwrite the active provider state

### Requirement: Provider-scoped caches and snapshots
The system SHALL partition provider-specific caches and restored UI state by CLI provider. Browser-mode provider switching MUST clear stale provider-scoped renderer and main-process caches before loading the new provider's project data.

#### Scenario: Restoring local context for CodeAgent
- **WHEN** the active context is `local` and the selected CLI provider is `codeagent`
- **THEN** the restored context snapshot is loaded from the `local` and `codeagent` namespace
- **AND** a `local` snapshot captured while `claude-code` was selected is ignored

#### Scenario: Reusing search cache
- **WHEN** a global search is performed after switching from `claude-code` to `codeagent`
- **THEN** cached Claude Code project lists are not reused for the CodeAgent search
- **AND** search results only include sessions from the selected provider

#### Scenario: Browser provider switch clears stale data
- **WHEN** browser-mode user switches from `claude-code` to `codeagent`
- **THEN** existing project list, repository groups, selected sessions, tabs, stats and search data from `claude-code` are cleared or namespaced away
- **AND** CodeAgent data loading starts from a clean provider-scoped state

#### Scenario: Browser loads provider-scoped statistics
- **WHEN** the user opens statistics in browser mode
- **THEN** the statistics HTTP request includes the selected `cliType`
- **AND** aggregated totals and breakdowns contain only sessions from that provider

### Requirement: Provider-scoped tab validation
The system SHALL validate restored session tabs against projects and worktrees from the selected CLI provider.

#### Scenario: Previous provider tabs are open
- **WHEN** the user switches from `claude-code` to `codeagent`
- **THEN** session tabs from Claude Code are closed or omitted unless they are valid in the CodeAgent project set
- **AND** the active tab and selected session are cleared or restored from the CodeAgent provider namespace
