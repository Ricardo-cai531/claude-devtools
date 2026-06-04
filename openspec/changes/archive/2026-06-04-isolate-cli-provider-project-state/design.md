## Context

The app now supports multiple CLI providers (`claude-code` and `codeagent`) through a shared set of project/session APIs. The intended behavior is provider-scoped: selecting CodeAgent should read CodeAgent's project directory and should not restore or search Claude Code projects.

The current implementation has several cross-provider leakage risks:

- Some `ProjectScanner` methods use `cliType ?? DEFAULT_CLI_TYPE` instead of the scanner instance default, so omitted arguments silently fall back to `claude-code`.
- Several helper paths only resolve the alternate provider when a `cliType` is explicitly supplied. Callers that omit it use the scanner's initial `projectsDir`.
- Renderer state snapshots are keyed by context only (`context-snapshot:<contextId>`), so local Claude Code and local CodeAgent share the same snapshot namespace.
- The search project cache stores one project list without the provider in the cache key.
- `fetchSessionDetail` calls the API without `selectedCliType`, even though the API/preload/main layers support a provider argument.

## Goals / Non-Goals

**Goals:**

- Make CLI provider selection a hard namespace boundary for projects, repository groups, sessions, searches, session details, and restored tabs.
- Ensure omitted provider arguments use the scanner instance default rather than global `claude-code`.
- Pass `selectedCliType` from renderer entry points that load provider-specific data.
- Scope cache and snapshot keys by provider so cached Claude Code data cannot appear in CodeAgent views.
- Cover the behavior with focused unit tests around provider switching and project/session lookup.

**Non-Goals:**

- Change the underlying CodeAgent or Claude Code on-disk formats.
- Rename product-level Claude-specific labels such as `CLAUDE.md` tracking.
- Redesign the provider switcher UI.
- Add migration code for long-lived snapshots beyond safe invalidation or provider-aware keying.

## Decisions

### Use Provider-Aware State Keys

Context snapshots should be keyed by both context and provider, for example `context-snapshot:<contextId>:<cliType>`. Snapshot metadata should include `cliType`, and loading should reject snapshots whose metadata does not match the requested provider.

Alternative considered: clear all snapshots on provider switch. That is simpler but loses useful per-provider UI restoration and does not prevent future call sites from reusing the same key.

### Make `ProjectScanner` Defaults Instance-Scoped

Methods inside `ProjectScanner` should use `cliType ?? this.cliType` when calculating an effective provider. Helpers such as `getProjectsDir`, `getTodosDir`, `resolveProjectPathForId`, `getSession`, `getSessionWithOptions`, `loadTodoData`, and subagent/search helpers should either accept and pass through the effective provider or use the instance default consistently.

Alternative considered: require every caller to pass `cliType`. That is desirable at API boundaries, but internal defaults still need to be correct for legacy callers and tests.

### Partition Main-Process Caches by Provider

`searchProjectCache` should be keyed by `CliType`, and cache invalidation should either clear all provider buckets or clear the selected provider bucket. File metadata caches can remain keyed by absolute path because provider directories produce different absolute paths; invalidation helpers should use the effective provider directory when one is available.

Alternative considered: drop search caching. That avoids leakage but regresses command palette performance on large session directories.

### Pass Provider Through Renderer Load Paths

Renderer slices and tab-opening flows should consistently pass `get().selectedCliType` to provider-specific API methods, including session detail, refresh-in-place, metrics/waterfall/group/subagent calls, repository refresh, global search, locate-by-id, and paginated session loading.

Alternative considered: have the HTTP/preload API infer provider from a global selected state. That would hide coupling and make races during provider switches harder to reason about.

### Reset or Validate Tabs on Provider Switch

Switching provider should clear active session tabs unless the restored provider-specific snapshot supplies valid tabs for that provider. Restored tabs must be validated against the fresh projects/repository groups for the same provider.

Alternative considered: keep tabs and lazily fail missing sessions. That preserves visual state but produces confusing cross-provider tab labels and error states.

## Risks / Trade-offs

- Provider switch races -> Use generation guards or read `selectedCliType` at request start, then ignore responses if the selected provider has changed before completion.
- Snapshot migration complexity -> Reject old snapshots without `cliType` metadata and allow the app to rebuild state from fresh provider data.
- Missed call site -> Add tests and search assertions for provider-specific API calls from renderer slices and IPC/HTTP routes.
- CodeAgent directory missing -> Treat missing provider directories as an empty CodeAgent project list, not as a reason to fall back to Claude Code.

## Migration Plan

1. Update snapshot storage to write provider-aware keys and metadata.
2. Update renderer provider switching to load/restore only the selected provider namespace.
3. Update `ProjectScanner` defaults, helper passthrough, and provider-scoped caches.
4. Update renderer API calls to pass `selectedCliType` wherever data is provider-specific.
5. Add regression tests for switching from Claude Code to CodeAgent with distinct project directories.
6. Run typecheck and focused tests for project scanning, renderer slices, and HTTP/IPC provider passthrough.

Rollback is straightforward: revert the code changes. Old snapshots are treated as cache only, so rejecting or replacing them does not require data migration.

## Open Questions

- Should provider-specific snapshots persist across app restarts longer than the current five-minute TTL?
- Should `clearProviderCaches` accept an optional `cliType` to avoid clearing all provider caches when only one provider is switched?
