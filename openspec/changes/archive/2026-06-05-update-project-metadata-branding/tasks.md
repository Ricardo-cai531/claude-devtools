## 1. Package Metadata

- [x] 1.1 Update `package.json.description` to mention Claude Code and CodeAgent session logs.
- [x] 1.2 Replace upstream `author`, `homepage`, `repository`, and `bugs` metadata with fork-owned values or remove inaccurate fields.
- [x] 1.3 Confirm package metadata remains valid JSON and compatible with existing build tooling.

## 2. Repository Metadata Scan

- [x] 2.1 Run a full text scan for upstream ownership metadata across package, README, GitHub, docs, scripts, release/updater, and config files while excluding generated/local/noise directories.
- [x] 2.2 Audit README links and badges that point to `matt1398/claude-devtools`.
- [x] 2.3 Keep explicit upstream attribution links where they are labeled as the original/base project.
- [x] 2.4 Replace or remove upstream release, issue, discussion, star, and badge links that imply current-fork ownership.
- [x] 2.5 Update `.github/FUNDING.yml` so sponsorship metadata no longer points to upstream.
- [x] 2.6 Review release/updater workflow and package publish metadata to ensure artifacts and updater feeds target the maintained fork.
- [x] 2.7 Review support/security/contributing docs and issue templates for upstream-owned links.

## 3. Regression Coverage

- [x] 3.1 Add a focused metadata test for `package.json` ownership fields.
- [x] 3.2 Add README source checks for upstream attribution versus misleading ownership calls to action.
- [x] 3.3 Add repository metadata scan checks for GitHub funding/workflow/release/updater/support files.

## 4. Verification

- [x] 4.1 Run the new focused metadata test.
- [x] 4.2 Run a final upstream metadata scan and inspect remaining matches for allowed attribution/noise.
- [x] 4.3 Run `pnpm typecheck`.
- [x] 4.4 Run `pnpm audit:cac`.
