## Why

`pnpm audit:cac` currently reports 19 historical marker findings even though most affected files are CAC-only files with `-cac` suffixes or documented non-source artifacts. This makes the audit noisy and weakens its value as a pre-sync gate.

## What Changes

- Refine CAC audit behavior so CAC-only `*-cac` files are accepted without requiring an internal region pair around the whole file.
- Document explicit exceptions for externally constrained files such as `README.md`, `cac-sync-exceptions-cac.json`, and the audit script itself.
- Preserve strict region requirements for CAC additions inside upstream/community files.
- Add or update tests so the audit passes for the current baseline and still catches unmarked upstream-file additions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cac-sync-boundary-rules`: Clarify audit expectations for CAC-only suffixed files, constrained files, exception configuration, and current-baseline pass criteria.

## Impact

- Affects `scripts/cac-sync-audit-cac.js`, `cac-sync-exceptions-cac.json`, and focused audit tests.
- May add documentation to `README.md` or OpenSpec specs explaining how to resolve future audit findings.
- No runtime application behavior changes.
