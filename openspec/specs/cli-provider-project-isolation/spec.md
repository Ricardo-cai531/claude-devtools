# cli-provider-project-isolation Specification

## Purpose
TBD - created by archiving change isolate-cli-provider-project-state. Update Purpose after archive.
## Requirements
### Requirement: Provider-scoped project discovery
The system SHALL list projects from the selected CLI provider's project directory only.

#### Scenario: Switching from Claude Code to CodeAgent
- **WHEN** the user changes the selected CLI provider from `claude-code` to `codeagent`
- **THEN** the project list and repository groups are loaded from the CodeAgent provider directory
- **AND** Claude Code projects are not displayed unless they also exist in the CodeAgent provider directory

#### Scenario: Selected provider directory is missing
- **WHEN** the selected CLI provider's project directory does not exist
- **THEN** the system displays an empty project list for that provider
- **AND** the system MUST NOT fall back to another provider's project directory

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

### Requirement: Provider-scoped caches and snapshots
The system SHALL partition provider-specific caches and restored UI state by CLI provider.

#### Scenario: Restoring local context for CodeAgent
- **WHEN** the active context is `local` and the selected CLI provider is `codeagent`
- **THEN** the restored context snapshot is loaded from the `local` and `codeagent` namespace
- **AND** a `local` snapshot captured while `claude-code` was selected is ignored

#### Scenario: Reusing search cache
- **WHEN** a global search is performed after switching from `claude-code` to `codeagent`
- **THEN** cached Claude Code project lists are not reused for the CodeAgent search
- **AND** search results only include sessions from the selected provider

### Requirement: Provider-scoped tab validation
The system SHALL validate restored session tabs against projects and worktrees from the selected CLI provider.

#### Scenario: Previous provider tabs are open
- **WHEN** the user switches from `claude-code` to `codeagent`
- **THEN** session tabs from Claude Code are closed or omitted unless they are valid in the CodeAgent project set
- **AND** the active tab and selected session are cleared or restored from the CodeAgent provider namespace

