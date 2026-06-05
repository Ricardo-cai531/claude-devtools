## 1. Audit Behavior

- [x] 1.1 Update `scripts/cac-sync-audit-cac.js` so marker findings skip CAC-only `*-cac` files.
- [x] 1.2 Keep marker findings for non-excepted upstream/community files with meaningful unwrapped additions.
- [x] 1.3 Review and narrow `cac-sync-exceptions-cac.json` entries for constrained docs/config/audit files.

## 2. Regression Coverage

- [x] 2.1 Add focused tests for `findMarkerFindingsCAC` or `auditDiffCAC` proving `*-cac` files do not require whole-file CAC regions.
- [x] 2.2 Add focused tests proving non-CAC upstream files still fail when meaningful additions lack CAC region markers.
- [x] 2.3 Add a baseline regression check or fixture asserting current configured audit has zero findings.

## 3. Verification

- [x] 3.1 Run `pnpm audit:cac` and confirm it passes.
- [x] 3.2 Run relevant audit tests.
- [x] 3.3 Run `pnpm typecheck`.
