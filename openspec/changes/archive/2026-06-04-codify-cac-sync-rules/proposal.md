## Why

Local CodeAgent/CAC changes after community base commit `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4` are currently mixed into upstream-shaped files without a consistent boundary convention. Clear CAC file names, identifiers, and region markers will make future upstream syncs easier to review, rebase, and conflict-resolve.

## What Changes

- Define CAC boundary rules for local-only additions made on top of the community base commit.
- Require new CAC-only files to use a `-cac` filename suffix where practical.
- Require CAC-specific additions inside existing upstream files to be wrapped with paired CAC region markers.
- Prefer isolating larger CAC-only logic into `*-cac` modules imported by upstream files.
- Add an audit path so future sync work can detect missing CAC markers and unsuffixed CAC-only files before rebasing or merging upstream changes.

## Capabilities

### New Capabilities
- `cac-sync-boundary-rules`: Defines how local CAC changes are named, marked, isolated, and audited relative to the community base.

### Modified Capabilities
- None.

## Impact

- Affects contributor rules, project documentation, and future changes touching source, tests, config, and OpenSpec artifacts.
- Future implementation may add an audit script and tests, and may rename or mark existing post-baseline CAC additions.
- No runtime API behavior is intended to change; this is a source-management and maintainability contract.
