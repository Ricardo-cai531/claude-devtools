## MODIFIED Requirements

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
