## ADDED Requirements

### Requirement: Browser HTTP requests preserve provider isolation
The system SHALL preserve selected CLI provider isolation for all browser-mode HTTP data requests.

#### Scenario: Browser loads CodeAgent projects
- **WHEN** the selected CLI provider is `codeagent` in browser mode
- **THEN** project and repository group HTTP requests include `cliType=codeagent`
- **AND** Claude Code projects are not returned unless they also exist under the CodeAgent provider directory

#### Scenario: Browser loads session detail after provider switch
- **WHEN** the user switches providers in browser mode and opens a session
- **THEN** session detail, metrics, groups, waterfall, subagent, and search HTTP requests use the active provider's `cliType`
- **AND** stale responses from the previously selected provider MUST NOT overwrite the active provider state

#### Scenario: Browser loads provider-scoped statistics
- **WHEN** the user opens statistics in browser mode
- **THEN** the statistics HTTP request includes the selected `cliType`
- **AND** aggregated totals and breakdowns contain only sessions from that provider
