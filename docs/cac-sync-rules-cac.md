# CAC Sync Boundary Rules

These rules protect local CodeAgent/CAC changes when syncing this repository with the upstream/community codebase.

## Community Base

The current community base is:

```text
7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4
```

Use this commit when auditing which files and lines are local CAC changes. When upstream is intentionally synced and the local delta is rebased, update the baseline in this document, `scripts/cac-sync-audit-cac.js`, and any audit configuration in the same change.

## New CAC Files

New CAC-only files MUST use `-cac` immediately before the extension when the filename is not externally constrained.

Examples:

```text
src/main/http/cliTypeHelpers-cac.ts
test/main/http/cliTypeHelpers-cac.test.ts
scripts/cac-sync-audit-cac.js
```

Allowed exceptions include files whose names are required by a framework, tool, package contract, or OpenSpec convention. Document each exception in the nearest relevant source comment, task note, or `cac-sync-exceptions-cac.json`.

## CAC Additions In Upstream Files

CAC additions inside upstream/community files MUST be wrapped with a region:

```ts
// #region CAC provider-scoped project state
// local CAC behavior
// #endregion CAC
```

The equivalent style is also allowed when it better matches the file:

```ts
// region CAC
// local CAC behavior
// endregion CAC
```

Small one-line CAC-specific additions still use a region wrapper. Do not rely on a detached file-level `// CAC:` comment.

## CAC Identifiers

New exported CAC-specific helpers, types, classes, constants, and reusable test utilities added inside shared or upstream-shaped files MUST include an explicit `CAC`, `Cac`, or `cac` marker following local naming conventions.

Examples:

```ts
export function buildCliTypeParamsCAC() {}
export interface ProviderProjectStateCAC {}
export const CODEAGENT_CAC_BASELINE = "...";
```

Do not treat ordinary words such as `cache`, `cached`, or `caching` as CAC markers.

## Isolation Preference

Prefer extracting substantial CAC-only logic into `*-cac` modules. Keep upstream/community files limited to small marked call sites and imports from `*-cac` modules when practical.

## Pre-Sync Audit

Run the audit before syncing with upstream:

```bash
pnpm audit:cac
```

Resolve each finding by renaming the file, extracting logic into a `*-cac` module, adding a CAC marker, or documenting a justified exception.
