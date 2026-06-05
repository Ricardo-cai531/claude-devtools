## MODIFIED Requirements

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

#### Scenario: Browser project discovery uses selected provider
- **WHEN** browser-mode renderer loads projects while `selectedCliType` is `codeagent`
- **THEN** the HTTP project and repository-group requests include `cliType=codeagent`
- **AND** returned projects are decoded and displayed as CodeAgent projects

#### Scenario: Browser project directory is unavailable
- **WHEN** browser-mode renderer receives an empty or failed project response for the selected provider because its directory is unavailable
- **THEN** the project area displays a provider-specific configuration prompt
- **AND** the system MUST NOT silently show Claude Code projects as fallback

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
