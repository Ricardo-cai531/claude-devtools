## Why

`package.json` still points homepage, repository, bugs, and author email to the upstream `matt1398/claude-devtools` project even though this fork now has CodeAgent-specific behavior and its own remotes. This can misdirect package consumers, release tooling, issue reporters, and generated metadata.

## What Changes

- Update package metadata to describe the current CodeAgent-capable fork rather than only the upstream Claude Code viewer.
- Replace upstream repository, homepage, bugs, and author/contact fields with current project-owned values or remove fields that cannot be represented accurately.
- Audit repository metadata surfaces beyond README, including GitHub funding/workflows, release/update publishing metadata, security/contributing docs, and scripts that generate package or updater links.
- Replace README badges/download/community links for upstream-only targets with current-fork links or remove them when the fork does not provide an equivalent target.
- Preserve explicit attribution that the project is based on `matt1398/claude-devtools`.
- Add a lightweight regression check so package metadata does not regress to upstream-only URLs.

## Capabilities

### New Capabilities

- `project-metadata-branding`: Covers repository/package/documentation metadata ownership, upstream attribution, and release/support links.

### Modified Capabilities

None.

## Impact

- Affects `package.json`, README files, GitHub metadata/config files, release/update configuration, and possibly documentation/support files.
- May add a focused test/source check for package metadata and README links.
- No runtime application behavior changes.
