## Why

Users often return to a small set of important sessions across different projects, but today quick access is tied to the currently selected project and its sidebar list. A dedicated favorites feature gives users a stable, app-level shortcut to important sessions without losing the existing project-scoped pin behavior.

## What Changes

- Add the ability to favorite and unfavorite individual sessions from session rows, session context menus, and active session views where appropriate.
- Add a top-right favorites entry that lists all favorite sessions across projects and opens a selected favorite quickly.
- Add favorite-session management so users can review, open, remove, and clean up favorites from one place.
- Persist favorite sessions in app configuration with enough metadata to display useful labels even before the original project/session list is loaded.
- Keep existing pinned-session behavior unchanged; pins continue to affect the current project's sidebar ordering only.

## Capabilities

### New Capabilities
- `favorite-sessions`: App-level session favorites, quick opening, and favorite management.

### Modified Capabilities

## Impact

- Shared configuration types and config migration/defaults for persisted favorite session entries.
- Main-process config IPC/HTTP handlers and validation for favorite/unfavorite/list/update operations.
- Renderer API client and Zustand session/navigation state for loading, toggling, and opening favorites.
- Sidebar session row/context menu UI, active session header or tab affordances, top-right TabBar action, and favorites management popover/panel.
- Tests for config persistence, store actions, favorite list resolution, and UI behavior.
