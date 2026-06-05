## Context

The CAC sync audit compares the working tree against community base `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4`. It currently checks two independent rules: new CAC-only source-like files need `-cac` suffixes, and added meaningful lines need CAC region markers unless the file is excepted.

This creates false positives for files that already communicate CAC ownership through their filename, especially `*-cac.ts`, `*-cac.test.ts`, and the audit script itself. It also reports constrained documentation/config files that cannot reasonably use source-code region markers.

## Goals / Non-Goals

**Goals:**

- Make `pnpm audit:cac` pass for the current repository baseline.
- Keep strict CAC region checks for additions inside upstream/community files.
- Treat `*-cac` files as CAC-only isolated units and avoid requiring whole-file region wrappers.
- Keep exception handling explicit and documented for constrained files.
- Add regression coverage for both accepted and rejected audit cases.

**Non-Goals:**

- Changing the community baseline commit.
- Renaming existing files that already follow `-cac` naming.
- Relaxing region requirements for upstream/community files.
- Changing runtime application behavior.

## Decisions

1. Skip marker checks for CAC-suffixed files.

   CAC-only files with `-cac` suffix already satisfy the isolation requirement. Requiring a region pair around the entire file adds noise without improving upstream merge visibility. Region markers remain required for additions to non-CAC upstream-shaped files.

2. Keep constrained-file exceptions in `cac-sync-exceptions-cac.json`.

   Files like `README.md` and JSON configs cannot consistently use source-code region comments. These should remain explicit exceptions with reasons rather than being hidden by broad audit logic.

3. Add tests around audit semantics rather than only updating config.

   The false-positive class should stay fixed for future CAC-only files. Tests should prove `*-cac` files pass marker audit, while unwrapped additions to upstream files still fail.

## Risks / Trade-offs

- [Risk] A developer may put upstream modifications into a `*-cac` file and expect it to patch existing behavior invisibly. -> The rule is acceptable because `*-cac` files are isolated modules and still require marked import/call sites in upstream files.
- [Risk] Exceptions may become too broad. -> Keep exception entries path-specific or narrowly globbed, with reasons.
- [Risk] Audit output may hide real issues in documentation. -> Only constrained docs/config exceptions should be added; source code in upstream files remains audited.
