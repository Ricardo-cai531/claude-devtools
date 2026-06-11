## Context

The app already has project-scoped pinned sessions and hidden sessions stored under `AppConfig.sessions`. Pinned sessions are loaded for the selected project, can be fetched by ID when they are outside the first paginated page, and affect sidebar ordering only. The new favorites feature needs a different scope: users should be able to mark sessions from any project and later access them from a global top-right entry, regardless of the currently selected project.

Session opening already flows through renderer tab/navigation state (`openTab`, `selectSession`, and session detail fetches) and the HTTP client has session lookup helpers (`findSessionById`, `getSessionsByIds`, project session detail APIs). The feature should follow these existing paths so favorites open exactly like normal session list items and remain compatible with multi-pane tabs.

## Goals / Non-Goals

**Goals:**
- Persist app-level favorite sessions across restarts.
- Support favorite/unfavorite from common session surfaces.
- Provide a top-right favorite sessions entry with fast open behavior.
- Provide management actions for reviewing and removing favorite entries.
- Preserve the current project-scoped pin behavior unchanged.
- Handle missing or deleted sessions gracefully without breaking the favorites list.

**Non-Goals:**
- Replacing pinned sessions or changing sidebar pinned ordering.
- Syncing favorites between machines or users.
- Adding tags, folders, notes, or arbitrary manual favorite entries.
- Re-parsing every project on app start solely to hydrate favorite metadata.

## Decisions

1. Store favorites as app-level session references in `AppConfig.sessions.favoriteSessions`.

   Each favorite entry should include `sessionId`, `projectId`, `cliType`, `favoritedAt`, and display snapshot fields such as `label`, `projectPath` or project display name, `createdAt`, and `updatedAt` when available. The reference fields are canonical for opening; snapshot fields keep the menu useful before the backing session has been loaded.

   Alternative considered: reuse `pinnedSessions`. This would overload project-scoped sorting with app-level navigation and make it impossible to keep existing pin semantics stable.

2. Add explicit config operations for favorite sessions instead of deriving favorites from renderer-only local state.

   The main process should expose IPC/HTTP operations to list, favorite, unfavorite, and optionally reorder or clear stale favorites. The renderer API client should mirror the existing `api.config.pinSession` style. This keeps Electron and web-mode access consistent and centralizes persistence validation.

   Alternative considered: store favorites in browser local storage. That would not match existing app config behavior and would diverge between Electron and HTTP/browser modes.

3. Open favorites through existing tab navigation.

   Clicking a favorite should call the same tab-opening path used by `SessionItem`: open a `type: 'session'` tab with `projectId`, `sessionId`, and a label, then select/fetch the session. Ctrl/Cmd-click can preserve the existing "open in new tab" convention when practical.

   Alternative considered: create a special favorites detail route. That would duplicate session-detail loading and create divergent behavior for the same session.

4. Hydrate favorites lazily and tolerate missing sessions.

   The favorites list should render persisted snapshot metadata immediately. When the menu/panel opens, it can attempt targeted lookups by project/session ID to refresh labels and detect missing sessions. Missing sessions remain visible with a clear unavailable state and a remove action.

   Alternative considered: scan all projects on startup to validate every favorite. This would add startup cost and duplicate existing project/session scanning work.

5. Use a compact top-right popover plus a fuller management surface.

   The TabBar top-right action should be an icon button using the existing lucide icon/button style. The popover should prioritize fast opening and expose a manage affordance. Management can be a modal or app tab consistent with existing settings/notifications surfaces, with actions to open, remove, and remove unavailable favorites.

   Alternative considered: put the full management table directly in the popover. That would make the primary quick-open interaction heavier and harder to scan.

## Risks / Trade-offs

- Favorite metadata can become stale if a session file changes or moves -> Use snapshot metadata for display, refresh targeted entries when the favorites UI opens, and keep removal available.
- Session IDs may not be globally unique across providers or projects -> Store `projectId` and `cliType` with `sessionId`, and use all three for identity.
- Adding another session state collection can duplicate pinned-session logic -> Extract small shared helpers only where it reduces meaningful duplication, while keeping favorite-specific semantics explicit.
- Top-right controls can become crowded -> Use an icon-only button with tooltip and a count/badge only when it remains visually compact.
- HTTP and Electron APIs can drift -> Add both API client coverage and main handler tests for config shape and favorite operations.

## Migration Plan

Add `favoriteSessions` as an optional config field with defaults in config loading/migration so existing configs continue to work. Rollback is safe because older app versions can ignore the extra config field, but users would lose access to the new favorites UI until the feature is restored.
