# Spec: CAC Sync Boundary Rules

## Capability
Local CodeAgent/CAC changes are named, isolated, marked, and audited against the current community base so future upstream synchronization can identify local deltas quickly.

## Requirements

### Requirement: Community base for CAC delta detection
The project SHALL treat commit `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4` as the current community base for identifying local CAC changes until maintainers intentionally update the baseline.

#### Scenario: Detecting local CAC changes
- **WHEN** maintainers audit local changes for upstream synchronization
- **THEN** the audit compares repository changes against commit `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4`

#### Scenario: Updating the community base
- **WHEN** maintainers intentionally advance the community base after syncing upstream
- **THEN** the new baseline is recorded in the CAC sync rules or audit configuration

### Requirement: CAC-only new files use suffix naming
New CAC-only source, test, script, helper, fixture, or configuration files SHALL include `-cac` immediately before the file extension when the filename is not externally constrained.

#### Scenario: Creating a CAC-only TypeScript helper
- **WHEN** a developer adds a CAC-only TypeScript helper file
- **THEN** the file is named with a `-cac.ts` suffix, such as `cliTypeHelpers-cac.ts`

#### Scenario: Creating a CAC-only test
- **WHEN** a developer adds a CAC-only test file
- **THEN** the file is named with a `-cac.test.ts` or equivalent `-cac` suffix before the extension

#### Scenario: Filename is externally constrained
- **WHEN** a CAC-only file cannot use the `-cac` suffix because a framework, tool, or package contract requires an exact filename
- **THEN** the exception is documented in the nearest relevant rules, design notes, task notes, or source comment

### Requirement: CAC additions inside upstream files are region-wrapped
Local CAC additions inside existing upstream/community files SHALL be wrapped in explicit CAC region markers so maintainers can search and review them during upstream synchronization.

#### Scenario: Adding a CAC block
- **WHEN** a developer adds CAC-specific code inside an upstream/community file
- **THEN** the added code is wrapped with `// region CAC <reason>` and `// endregion CAC`, or with the equivalent `// #region CAC <reason>` and `// #endregion CAC` marker style

#### Scenario: Adding a small CAC line
- **WHEN** a developer adds a small one-line CAC-specific change inside an upstream/community file
- **THEN** the line is still wrapped with a CAC region pair rather than relying on a detached file-level or trailing `// CAC:` comment

#### Scenario: Reviewing upstream sync conflicts
- **WHEN** maintainers resolve conflicts in an upstream/community file
- **THEN** CAC-marked additions remain searchable through paired `region CAC` / `endregion CAC` markers

### Requirement: CAC-specific shared identifiers are searchable
New exported CAC-specific functions, types, classes, constants, and reusable helpers added inside shared or upstream-shaped files SHALL include a `CAC`, `Cac`, or `cac` identifier marker consistent with the surrounding language naming convention.

#### Scenario: Adding an exported CAC helper
- **WHEN** a developer adds an exported CAC-specific helper function
- **THEN** the helper name includes an explicit CAC marker, such as `startOtlpCollectorCAC` or `buildCliTypeParamsCAC`

#### Scenario: Adding CAC-specific types
- **WHEN** a developer adds a CAC-specific type, interface, class, or constant
- **THEN** the identifier includes an explicit CAC marker, such as `OtlpCollectorRecordCAC` or `CODEAGENT_CAC_BASELINE`

#### Scenario: Avoiding false positives
- **WHEN** audit tooling checks for CAC identifiers
- **THEN** ordinary words that merely contain the letters `cac`, such as `cache` or `cached`, are not treated as explicit CAC markers

### Requirement: CAC-only logic is isolated when practical
Large CAC-only logic added to upstream/community files SHALL be extracted into `*-cac` modules when extraction reduces conflict risk without making the call site unclear.

#### Scenario: Adding large CAC behavior to an upstream file
- **WHEN** a developer needs to add a substantial CAC-only branch, helper, or workflow to an existing upstream/community file
- **THEN** the developer places the substantial logic in a `*-cac` module and keeps only a small marked call site in the upstream file

#### Scenario: Importing a CAC-only module
- **WHEN** an upstream/community file imports CAC-only local logic
- **THEN** the import path points to a module with a `-cac` filename suffix unless an exception is documented

### Requirement: CAC sync audit exists
The project SHALL provide a repeatable audit path that maintainers can run or follow before syncing with upstream to find CAC-only files missing `-cac` suffixes and CAC additions inside upstream/community files missing explicit markers. The audit MUST avoid reporting CAC-only `*-cac` files solely because their whole-file contents are not wrapped in CAC regions.

#### Scenario: Running a pre-sync audit
- **WHEN** maintainers prepare to sync with upstream/community code
- **THEN** they can run or follow the CAC sync audit to list files and additions that violate CAC boundary rules

#### Scenario: Audit reports actionable findings
- **WHEN** the audit detects a new CAC-only file without a `-cac` suffix or an upstream-file addition without CAC markers
- **THEN** the audit reports the affected path and enough context for maintainers to rename, extract, mark, or document an exception

#### Scenario: CAC-only suffixed file passes marker audit
- **WHEN** a new or changed auditable file path includes a `-cac` filename suffix
- **THEN** the audit treats the file name as the CAC ownership marker
- **AND** the audit does not require a file-wide `region CAC` pair inside that file

#### Scenario: Upstream file still requires region markers
- **WHEN** a non-excepted upstream/community file receives meaningful CAC additions
- **THEN** the audit requires those additions to be wrapped in paired CAC region markers

#### Scenario: Current baseline passes audit
- **WHEN** maintainers run `pnpm audit:cac` against the configured CAC baseline
- **THEN** the command exits successfully unless new unmarked or unexcepted CAC boundary violations were introduced

### Requirement: CAC audit exceptions are explicit
The project SHALL document constrained CAC audit exceptions in the audit configuration with a path and reason. Exceptions MUST be used only when naming or region markers are impractical because of external file contracts, data format limits, or non-source artifact conventions.

#### Scenario: Constrained file is excepted
- **WHEN** an externally constrained file cannot use a `-cac` suffix or source-code CAC region comments
- **THEN** the audit configuration records a narrow path exception and a reason

#### Scenario: Broad source exception is avoided
- **WHEN** a source file can be named with `-cac` or can use CAC region comments
- **THEN** maintainers do not add a broad marker exception for that source path
