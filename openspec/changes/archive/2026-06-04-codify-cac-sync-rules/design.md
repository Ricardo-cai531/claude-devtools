## Context

This repository tracks an upstream/community codebase plus local CodeAgent/CAC behavior. The local delta since community base commit `7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4` includes new files and additions inside upstream-shaped files across main process services, HTTP routes, IPC, renderer state, UI, shared API types, tests, and OpenSpec specs.

Without a visible boundary convention, future upstream syncs require maintainers to infer which code is community-owned and which code is local CAC-owned. The referenced CodeAgentCLI package already uses a lightweight convention: `*-cac` files, `CAC` suffixes in local identifiers, and `// region CAC` / `// #region CAC` markers.

## Goals / Non-Goals

**Goals:**
- Establish a durable source-management convention for CAC-only code.
- Make new CAC-only files visually distinct through a `-cac` filename suffix.
- Make CAC additions inside upstream files searchable through paired region markers and CAC-named identifiers.
- Prefer extracting larger CAC additions into isolated `*-cac` modules to reduce future upstream merge conflicts.
- Provide an audit path that can be run before syncing with upstream.

**Non-Goals:**
- Change runtime behavior of CodeAgent, Claude, HTTP, IPC, scanning, or renderer flows.
- Rename framework-required files or generated artifacts when their names are externally constrained.
- Rewrite all historical code unrelated to the post-baseline local delta.
- Block small one-line upstream-file additions from using concise CAC comments when a region block would be noisy.

## Decisions

1. Use `-cac` for CAC-only filenames.
   - New local-only source, test, script, fixture, and helper files will place `-cac` before the extension where practical, such as `cliTypeHelpers-cac.ts` or `httpClient-cac.test.ts`.
   - Alternatives considered: directory-only isolation or prefixing with `cac-`. A suffix keeps related files sorted near upstream counterparts and matches the referenced CodeAgentCLI style.

2. Use CAC markers for additions inside upstream files.
   - Local additions to upstream files will be wrapped with `// region CAC <reason>` and `// endregion CAC`, or the equivalent `// #region CAC <reason>` and `// #endregion CAC` style.
   - Small one-line additions still use a region pair so the boundary is explicit in future upstream syncs.
   - Alternatives considered: relying only on git history. That fails after rebases, squashes, or upstream rewrites.

3. Use CAC naming for exported local identifiers.
   - CAC-specific exported functions, types, classes, constants, and test helpers added inside shared files will include a `CAC`/`Cac`/`cac` marker following the local naming convention.
   - This makes references searchable even when code is moved during conflict resolution.

4. Add an audit workflow rather than enforcing everything only through review.
   - Implementation should add either a script plus tests or a documented checklist at minimum. A script is preferred for detecting newly added post-baseline files that lack `-cac` and meaningful CAC additions that lack markers.
   - The audit should use the baseline commit as configuration so the community base can be updated intentionally later.

## Risks / Trade-offs

- Marker noise in dense files -> Use region markers for blocks and short `// CAC:` comments only for small additions.
- False positives from ordinary words containing `cac`, such as `cache` -> Audit logic must match explicit CAC tokens or filename suffixes, not arbitrary substrings.
- Framework naming constraints -> Allow documented exceptions for files that cannot be renamed.
- Large existing deltas may take multiple passes to fully normalize -> Start with rules and audit coverage, then incrementally rename/extract/mark affected files.
