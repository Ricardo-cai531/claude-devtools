## 1. Configuration And API

- [x] 1.1 Add a `favoriteSessions` collection to shared app config types with session ID, project ID, CLI provider, favorited timestamp, and display snapshot metadata.
- [x] 1.2 Update config defaults and migration/loading logic so existing configs receive an empty favorites collection without losing pinned or hidden sessions.
- [x] 1.3 Add main-process config manager methods to list, add, remove, and update favorite session entries with stable identity based on CLI provider, project ID, and session ID.
- [x] 1.4 Add IPC and HTTP config handlers for favorite-session operations with parameter validation and safe error handling.
- [x] 1.5 Extend the renderer API client and shared API types with favorite-session methods matching the existing config API style.

## 2. Renderer State And Navigation

- [x] 2.1 Add Zustand state and actions for loading favorites, toggling a session favorite, removing favorites, refreshing favorite metadata, and opening a favorite.
- [x] 2.2 Ensure favorite toggles use optimistic updates with rollback on persistence failure.
- [x] 2.3 Open favorite sessions through the existing tab workflow using stored project ID, session ID, CLI provider, and label.
- [x] 2.4 Add targeted favorite hydration so missing or stale entries are refreshed when the favorites UI opens without scanning all projects.
- [x] 2.5 Preserve existing pinned and hidden session behavior while favorites are loaded or changed.

## 3. User Interface

- [x] 3.1 Add favorite/unfavorite affordances to session row/context-menu surfaces, including a clickable star toggle on the right side of each session title.
- [x] 3.2 Add a top-right TabBar favorites button with tooltip, compact count/active state, and a popover listing favorite sessions.
- [x] 3.3 Implement quick-open behavior from the favorites popover, including another-project favorites and modifier-click behavior where it matches existing session opening conventions.
- [x] 3.4 Implement a favorites management surface for reviewing, opening, removing, and cleaning unavailable favorite entries.
- [x] 3.5 Add empty, loading, unavailable, and error states for the favorites popover and management surface.
- [x] 3.6 Ensure the UI remains responsive and non-overlapping in compact tabbar widths and split-pane layouts.

## 4. Tests And Verification

- [x] 4.1 Add unit tests for config defaults, migration, deduplication, and favorite add/remove/update behavior.
- [x] 4.2 Add API/handler tests for IPC or HTTP favorite-session endpoints, including invalid input and missing-session handling.
- [x] 4.3 Add store tests for optimistic favorite toggles, rollback, quick-open routing, and preserving pinned-session state.
- [x] 4.4 Add component tests or targeted UI coverage for favorite icons, the top-right popover, empty state, unavailable state, and management removal.
- [x] 4.5 Run `pnpm typecheck` and the relevant `pnpm test` suites for session/config/UI behavior.
