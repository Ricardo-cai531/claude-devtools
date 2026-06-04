## 1. Rule Documentation

- [x] 1.1 Add project-level CAC sync boundary rules that record baseline commit `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4`.
- [x] 1.2 Document `-cac` filename suffix requirements, allowed naming exceptions, and examples matching the CodeAgentCLI CAC convention.
- [x] 1.3 Document required CAC region wrappers for additions inside upstream/community files.
- [x] 1.4 Document CAC identifier naming expectations for exported CAC-specific helpers, types, classes, and constants.

## 2. Audit Tooling

- [x] 2.1 Add a CAC sync audit script or command that compares local changes against the configured community base commit.
- [x] 2.2 Make the audit report new CAC-only files that do not use a `-cac` suffix, while allowing documented externally constrained filenames.
- [x] 2.3 Make the audit report likely upstream-file additions that lack paired CAC region wrappers.
- [x] 2.4 Ensure audit matching avoids false positives for ordinary words such as `cache` or `cached`.

## 3. Tests

- [x] 3.1 Add focused tests for `-cac` filename detection and exception handling.
- [x] 3.2 Add focused tests for CAC region, identifier marker, and filename marker detection.
- [x] 3.3 Add focused tests that verify `cache`/`cached` are not treated as CAC markers.

## 4. Existing Local Delta Normalization

- [x] 4.1 Review files added since baseline commit `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4` and rename or document exceptions for CAC-only files that lack `-cac`.
- [x] 4.2 Review existing upstream/community files modified since baseline and add paired CAC region wrappers where required.
- [x] 4.3 Extract substantial CAC-only logic from upstream/community files into `*-cac` modules where doing so reduces upstream sync conflict risk.
- [x] 4.4 Update affected imports, tests, and references after any CAC file renames or extractions.

## 5. Verification

- [x] 5.1 Run the CAC sync audit and resolve or document all reported findings.
- [x] 5.2 Run `pnpm typecheck`.
- [x] 5.3 Run focused tests for the CAC sync audit and affected renamed/marked code.
- [x] 5.4 Run `pnpm test` if the focused changes touch shared parsing, discovery, store, IPC, or HTTP behavior broadly.
