## Context

This repository is a CodeAgent-focused modification of `matt1398/claude-devtools`. The README already explains that relationship, but `package.json` still contains upstream-owned metadata in fields used by package managers and release tooling.

The current canonical GitHub repository for this fork is `https://github.com/Ricardo-cai531/claude-devtools.git`. GitCode may also be used as a push remote, but package metadata and GitHub release/updater publishing should expose one canonical repository URL.

Initial scan findings:

- `package.json` still points `author.email`, `homepage`, `repository.url`, and `bugs.url` at `matt1398/claude-devtools`, and the description only mentions Claude Code.
- `README.md` contains upstream badges, release/download links, issue/discussion links, star prompts, and star-history images that read like current-project calls to action.
- `.github/FUNDING.yml` still points sponsorship to `matt1398`.
- `.github/workflows/release.yml` uses `electron-builder --publish always`; its target repository is driven by package/repository metadata and `GITHUB_TOKEN`, so metadata correctness directly affects upgrade/release behavior.
- Local memory/artifact folders such as `.omc/**`, generated assets, `node_modules`, `out`, `dist-electron`, and archived OpenSpec changes are scan noise and should not drive source changes.

## Goals / Non-Goals

**Goals:**

- Point package metadata at the current fork repository and issue tracker.
- Describe the project as supporting both Claude Code and CodeAgent sessions.
- Keep upstream attribution in README/documentation prose.
- Remove or replace upstream-only badges/download links when they imply releases or support happen in the upstream repository.
- Remove or replace GitHub metadata that directs funding, support, releases, or updater publishing toward upstream.
- Add a repeatable repository scan/test that covers package metadata, README ownership links, GitHub config, and release/updater metadata.

**Non-Goals:**

- Renaming the npm package or Electron product name.
- Changing application runtime branding, icons, bundle identifiers, or release signing behavior.
- Removing all references to Claude Code; Claude Code is still a supported provider.
- Removing attribution to `matt1398/claude-devtools`.
- Editing local/generated scan-noise directories such as `.omc`, `node_modules`, build outputs, media assets, or archived historical OpenSpec content.

## Decisions

1. Use the fork GitHub repository as canonical package metadata.

   `package.json.homepage`, `repository.url`, and `bugs.url` should point to `Ricardo-cai531/claude-devtools`. This keeps generated links, issue reporting, and release metadata consistent with the maintained fork.

2. Keep attribution separate from ownership metadata.

   README should continue to state that this project is based on `matt1398/claude-devtools`, but badges, downloads, support links, and "star this repo" calls should not send users to upstream unless the text explicitly says it is an upstream reference.

3. Add source-level metadata checks.

   A lightweight test should parse `package.json` and scan key repository metadata files to ensure upstream URLs do not reappear in ownership/support/release fields. This is cheaper and clearer than a broad lint rule.

4. Treat release/updater configuration as ownership metadata.

   Electron Builder's GitHub publisher and `electron-updater` feed generation can be affected by repository metadata. The release workflow does not need a functional rewrite, but package metadata and tests must make the publish target unambiguous.

## Risks / Trade-offs

- [Risk] Upstream release badges may be removed before this fork has equivalent releases. -> Prefer no badge over a misleading upstream badge.
- [Risk] Some upstream documentation links are still useful. -> Keep them only when the surrounding text clearly refers to upstream documentation or original project context.
- [Risk] Future remote changes could make hard-coded metadata stale. -> Tests should assert no upstream ownership metadata, not require every optional link forever.
- [Risk] Removing funding metadata may disable sponsorship UI. -> Prefer no funding target over sending sponsorship to the wrong project owner.
