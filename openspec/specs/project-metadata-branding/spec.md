# project-metadata-branding Specification

## Purpose
TBD - created by archiving change update-project-metadata-branding. Update Purpose after archive.

## Requirements
### Requirement: Package metadata identifies the maintained fork
The project SHALL keep package ownership metadata aligned with the maintained CodeAgent-capable fork rather than the upstream source repository.

#### Scenario: Package repository metadata
- **WHEN** maintainers inspect `package.json`
- **THEN** `repository.url` points to the maintained fork repository
- **AND** it does not point to `matt1398/claude-devtools`

#### Scenario: Package support metadata
- **WHEN** maintainers inspect package homepage and bugs metadata
- **THEN** support and homepage links point to the maintained fork or are omitted when no accurate fork-owned target exists
- **AND** they do not point users to upstream issues or releases as if they were this fork's support channel

#### Scenario: Package description includes supported providers
- **WHEN** package metadata is displayed by tooling
- **THEN** the description indicates that the app supports Claude Code and CodeAgent session logs

#### Scenario: Release publisher uses fork metadata
- **WHEN** release tooling derives GitHub publish or updater feed metadata from package configuration
- **THEN** the derived repository owner/name identifies the maintained fork
- **AND** it does not identify `matt1398/claude-devtools`

### Requirement: Documentation separates attribution from ownership links
The project SHALL preserve upstream attribution while ensuring current project badges, download links, support links, and star prompts do not misleadingly target upstream resources.

#### Scenario: Upstream attribution remains visible
- **WHEN** users read README project context
- **THEN** the README states that the project is based on `matt1398/claude-devtools`

#### Scenario: Current project calls to action use fork links
- **WHEN** users click README repository, issue, discussion, download, or star calls to action for this fork
- **THEN** those links point to the maintained fork or are removed if the fork-owned target is not available

#### Scenario: Upstream links are clearly labeled
- **WHEN** README links to upstream resources
- **THEN** the surrounding text makes clear that the link refers to the original upstream project rather than this fork's support or release channel

### Requirement: Repository platform metadata identifies the maintained fork
The project SHALL keep repository platform metadata aligned with the maintained fork or omit inaccurate fields.

#### Scenario: Funding metadata is not upstream-owned
- **WHEN** GitHub reads `.github/FUNDING.yml`
- **THEN** sponsorship targets are either owned by the maintained fork owner or omitted
- **AND** the file does not direct funding to `matt1398`

#### Scenario: Issue templates and support docs use fork targets
- **WHEN** users follow issue, discussion, security, or contributing links from repository metadata/docs
- **THEN** those links point to the maintained fork or are clearly labeled as upstream references

#### Scenario: Release workflow remains fork-safe
- **WHEN** GitHub release workflow publishes artifacts or updater metadata
- **THEN** it publishes to the current repository context using fork-owned metadata
- **AND** it does not hard-code upstream repository URLs

### Requirement: Metadata regression coverage
The project SHALL include a focused regression check that prevents upstream ownership metadata from returning unnoticed.

#### Scenario: Package metadata test
- **WHEN** metadata tests run
- **THEN** they fail if `package.json` ownership fields point to `matt1398/claude-devtools`

#### Scenario: README ownership link test
- **WHEN** metadata tests run
- **THEN** they fail if README support or call-to-action links point to upstream while describing this fork

#### Scenario: Repository metadata scan test
- **WHEN** metadata tests run
- **THEN** they scan package metadata, README files, GitHub metadata, and release/updater config for upstream ownership links
- **AND** they ignore generated files, local memory/state, build outputs, media assets, node_modules, and archived historical specs
