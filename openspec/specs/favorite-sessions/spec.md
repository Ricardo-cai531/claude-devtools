## ADDED Requirements

### Requirement: Favorite Session Persistence
The system SHALL allow users to mark and unmark sessions as app-level favorites, and SHALL persist favorites across application restarts independently from project-scoped pinned sessions.

#### Scenario: Favorite a session
- **WHEN** a user favorites a session from a supported session surface
- **THEN** the system stores a favorite entry containing the session ID, project ID, CLI provider, favorite timestamp, and available display metadata
- **AND** the session appears in the global favorites list without requiring the current project sidebar to be selected

#### Scenario: Unfavorite a session
- **WHEN** a user unfavorites a favorited session
- **THEN** the system removes that session from the persisted favorites list
- **AND** existing pinned-session state for the same session is unchanged

#### Scenario: Load favorites after restart
- **WHEN** the application starts with persisted favorite sessions
- **THEN** the favorites state is loaded from app configuration
- **AND** the top-right favorites entry can render those favorites before the related project session list is loaded

### Requirement: Session Title Favorite Toggle
The system SHALL show a clickable five-point star control on the right side of each session title row so users can directly toggle that session's favorite state.

#### Scenario: Favorite from session title row
- **WHEN** a session is not favorited and the user clicks the star control to the right of the session title
- **THEN** the system favorites the session
- **AND** the star becomes visibly highlighted
- **AND** the click does not open or select the session row

#### Scenario: Unfavorite from session title row
- **WHEN** a session is favorited and the user clicks the highlighted star control to the right of the session title
- **THEN** the system removes the session from favorites
- **AND** the star becomes visibly dimmed
- **AND** existing pinned-session state for the same session is unchanged

### Requirement: Favorite Session Quick Open
The system SHALL provide a top-right favorites entry that lists all favorite sessions and allows users to quickly open a selected favorite.

#### Scenario: Open favorite from top-right list
- **WHEN** a user opens the favorites entry and selects a favorite session
- **THEN** the system opens that session using the existing session tab workflow
- **AND** the opened tab uses the favorite entry's project ID, session ID, CLI provider, and label

#### Scenario: Favorite belongs to another project
- **WHEN** a user opens a favorite whose project is not the currently selected sidebar project
- **THEN** the system still opens the correct session for the favorite's stored project
- **AND** it does not require the user to manually switch projects first

#### Scenario: Favorite session is unavailable
- **WHEN** a favorite references a session that can no longer be found
- **THEN** the favorites UI keeps the entry visible with an unavailable state
- **AND** the user can remove the stale favorite from favorites management

### Requirement: Favorite Session Management
The system SHALL provide management controls for favorite sessions so users can review, open, and remove favorites from one place.

#### Scenario: Review favorite sessions
- **WHEN** a user opens favorite session management
- **THEN** the system displays the favorite sessions with session label, project identity, CLI provider when relevant, and favorited time
- **AND** the list is ordered with the most recently favorited sessions first unless the user has explicitly reordered them

#### Scenario: Remove favorite from management
- **WHEN** a user removes a favorite from the management surface
- **THEN** the favorite is removed from persisted configuration
- **AND** the top-right favorites list updates without requiring an application restart

#### Scenario: Manage empty favorites
- **WHEN** the user has no favorite sessions
- **THEN** the favorites entry and management surface show an empty state
- **AND** no project/session scan is required just to display that empty state
