/**
 * Session slice - manages session list state and pagination.
 */

import { api } from '@renderer/api';
import type { CliType, FavoriteSessionEntry, FavoriteSessionInput } from '@shared/types';
import { createLogger } from '@shared/utils/logger';

// region CAC provider-scoped session lists
import { buildSessionCacheKey } from './projectSlice';
// endregion CAC

import type { AppState } from '../types';
import type { Session, SessionSortMode } from '@renderer/types/data';
import type { StateCreator } from 'zustand';

const logger = createLogger('Store:session');

/**
 * Tracks the latest in-place refresh generation per project.
 * Used to guarantee last-write-wins under rapid file change events.
 */
const projectRefreshGeneration = new Map<string, number>();

// region CAC favorite sessions
function favoriteKey(
  favorite: Pick<FavoriteSessionEntry, 'cliType' | 'projectId' | 'sessionId'>
): string {
  return `${favorite.cliType}:${favorite.projectId}:${favorite.sessionId}`;
}

function buildFavoriteInput(
  session: Session,
  projectId: string,
  cliType: CliType
): FavoriteSessionInput {
  const projectParts = session.projectPath.split(/[\\/]/).filter(Boolean);
  return {
    sessionId: session.id,
    projectId,
    cliType,
    label: session.firstMessage?.slice(0, 80) ?? 'Untitled',
    projectPath: session.projectPath,
    projectName: projectParts[projectParts.length - 1],
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    unavailable: false,
  };
}
// endregion CAC

// =============================================================================
// Slice Interface
// =============================================================================

export interface SessionSlice {
  // State
  sessions: Session[];
  selectedSessionId: string | null;
  sessionsLoading: boolean;
  sessionsError: string | null;
  // Pagination state
  sessionsCursor: string | null;
  sessionsHasMore: boolean;
  sessionsTotalCount: number;
  sessionsLoadingMore: boolean;
  // Pinned sessions
  pinnedSessionIds: string[];
  // region CAC favorite sessions
  favoriteSessions: FavoriteSessionEntry[];
  favoriteSessionsLoading: boolean;
  favoriteSessionsError: string | null;
  // endregion CAC
  // Hidden sessions
  hiddenSessionIds: string[];
  showHiddenSessions: boolean;
  // Multi-select
  sidebarSelectedSessionIds: string[];
  sidebarMultiSelectActive: boolean;
  // Sort mode
  sessionSortMode: SessionSortMode;

  // Actions
  fetchSessions: (projectId: string) => Promise<void>;
  fetchSessionsInitial: (projectId: string) => Promise<void>;
  fetchSessionsMore: () => Promise<void>;
  resetSessionsPagination: () => void;
  selectSession: (id: string) => void;
  clearSelection: () => void;
  /** Refresh sessions list without loading states - for real-time updates */
  refreshSessionsInPlace: (projectId: string) => Promise<void>;
  /** Toggle pin/unpin for a session */
  togglePinSession: (sessionId: string) => Promise<void>;
  /** Load pinned sessions from config for current project */
  loadPinnedSessions: () => Promise<void>;
  // region CAC favorite sessions
  loadFavoriteSessions: () => Promise<void>;
  toggleFavoriteSession: (session: Session, projectId?: string) => Promise<void>;
  removeFavoriteSession: (favorite: FavoriteSessionEntry) => Promise<void>;
  refreshFavoriteSessions: () => Promise<void>;
  openFavoriteSession: (favorite: FavoriteSessionEntry, options?: { forceNewTab?: boolean }) => void;
  // endregion CAC
  /** Set session sort mode */
  setSessionSortMode: (mode: SessionSortMode) => void;
  /** Toggle hide/unhide for a session */
  toggleHideSession: (sessionId: string) => Promise<void>;
  /** Bulk hide sessions */
  hideMultipleSessions: (sessionIds: string[]) => Promise<void>;
  /** Bulk unhide sessions */
  unhideMultipleSessions: (sessionIds: string[]) => Promise<void>;
  /** Load hidden sessions from config for current project */
  loadHiddenSessions: () => Promise<void>;
  /** Toggle showing hidden sessions in sidebar */
  toggleShowHiddenSessions: () => void;
  /** Toggle one session's checkbox in sidebar multi-select */
  toggleSidebarSessionSelection: (sessionId: string) => void;
  /** Clear all selections and exit multi-select mode */
  clearSidebarSelection: () => void;
  /** Enter/exit selection mode */
  toggleSidebarMultiSelect: () => void;
  /** Bulk pin for multi-select */
  pinMultipleSessions: (sessionIds: string[]) => Promise<void>;
}

// =============================================================================
// Slice Creator
// =============================================================================

export const createSessionSlice: StateCreator<AppState, [], [], SessionSlice> = (set, get) => ({
  // Initial state
  sessions: [],
  selectedSessionId: null,
  sessionsLoading: false,
  sessionsError: null,
  // Pagination state
  sessionsCursor: null,
  sessionsHasMore: false,
  sessionsTotalCount: 0,
  sessionsLoadingMore: false,
  // Pinned sessions
  pinnedSessionIds: [],
  // region CAC favorite sessions
  favoriteSessions: [],
  favoriteSessionsLoading: false,
  favoriteSessionsError: null,
  // endregion CAC
  // Hidden sessions
  hiddenSessionIds: [],
  showHiddenSessions: false,
  // Multi-select
  sidebarSelectedSessionIds: [],
  sidebarMultiSelectActive: false,
  // Sort mode
  sessionSortMode: 'recent' as SessionSortMode,

  // Fetch sessions for a specific project (legacy - not paginated)
  fetchSessions: async (projectId: string) => {
    set({ sessionsLoading: true, sessionsError: null });
    // region CAC provider-scoped session lists
    const cliType: CliType = get().selectedCliType;
    try {
      const sessions = await api.getSessions(projectId, cliType);
      if (get().selectedCliType !== cliType) {
        return;
      }
    // endregion CAC
      // Sort by max of updatedAt/createdAt (descending)
      const sorted = [...sessions].sort(
        (a, b) =>
          Math.max(b.updatedAt ?? b.createdAt, b.createdAt) -
          Math.max(a.updatedAt ?? a.createdAt, a.createdAt)
      );
      set({ sessions: sorted, sessionsLoading: false });
    } catch (error) {
      set({
        sessionsError: error instanceof Error ? error.message : 'Failed to fetch sessions',
        sessionsLoading: false,
      });
    }
  },

  // Fetch initial page of sessions (paginated)
  fetchSessionsInitial: async (projectId: string) => {
    // region CAC provider-scoped session lists
    const cliType: CliType = get().selectedCliType;
    // endregion CAC
    set({
      sessionsLoading: true,
      sessionsError: null,
      sessions: [],
      sessionsCursor: null,
      sessionsHasMore: false,
      sessionsTotalCount: 0,
    });
    try {
      const result = await api.getSessionsPaginated(
        projectId,
        null,
        20,
        {
          includeTotalCount: false,
          prefilterAll: false,
          metadataLevel: 'light',
        },
        cliType
      );
      // region CAC provider-scoped session lists
      if (get().selectedCliType !== cliType) {
        return;
      }
      // endregion CAC
      set({
        sessions: result.sessions,
        sessionsCursor: result.nextCursor,
        sessionsHasMore: result.hasMore,
        sessionsTotalCount: result.totalCount,
        sessionsLoading: false,
      });

      const cacheProjectId = get().selectedProjectId;
      if (cacheProjectId) {
        // region CAC provider-scoped session lists
        get()._sessionCache.set(buildSessionCacheKey(cliType, cacheProjectId), {
          sessions: result.sessions,
          cursor: result.nextCursor,
          hasMore: result.hasMore,
          totalCount: result.totalCount,
          timestamp: Date.now(),
        });
        // endregion CAC
      }

      // Load pinned and hidden sessions after fetching session list
      void get().loadPinnedSessions();
      void get().loadHiddenSessions();
    } catch (error) {
      set({
        sessionsError: error instanceof Error ? error.message : 'Failed to fetch sessions',
        sessionsLoading: false,
      });
    }
  },

  // Fetch more sessions (next page)
  fetchSessionsMore: async () => {
    const state = get();
    const { selectedProjectId, sessionsCursor, sessionsHasMore, sessionsLoadingMore } = state;
    // region CAC provider-scoped session lists
    const cliType: CliType = state.selectedCliType;
    // endregion CAC

    // Guard: don't fetch if already loading, no more pages, or no project
    if (!selectedProjectId || !sessionsHasMore || sessionsLoadingMore || !sessionsCursor) {
      return;
    }

    set({ sessionsLoadingMore: true });
    try {
      const result = await api.getSessionsPaginated(
        selectedProjectId,
        sessionsCursor,
        20,
        {
          includeTotalCount: false,
          prefilterAll: false,
          metadataLevel: 'light',
        },
        cliType
      );
      // region CAC provider-scoped session lists
      if (get().selectedCliType !== cliType) {
        return;
      }
      // endregion CAC
      const existingIds = new Set(get().sessions.map((s) => s.id));
      const newSessions = result.sessions.filter((s) => !existingIds.has(s.id));
      set((prevState) => {
        // Deduplicate: pinned sessions fetched earlier may appear in paginated results.
        const nextSessions = [...prevState.sessions, ...newSessions];
        const inferredTotalLowerBound = nextSessions.length + (result.hasMore ? 1 : 0);
        const stableTotalCount = Math.max(
          prevState.sessionsTotalCount,
          result.totalCount,
          inferredTotalLowerBound
        );
        return {
          sessions: nextSessions,
          sessionsCursor: result.nextCursor,
          sessionsHasMore: result.hasMore,
          sessionsTotalCount: stableTotalCount,
          sessionsLoadingMore: false,
        };
      });
    } catch (error) {
      set({
        sessionsError: error instanceof Error ? error.message : 'Failed to fetch more sessions',
        sessionsLoadingMore: false,
      });
    }
  },

  // Reset pagination state
  resetSessionsPagination: () => {
    set({
      sessions: [],
      sessionsCursor: null,
      sessionsHasMore: false,
      sessionsTotalCount: 0,
      sessionsLoadingMore: false,
      sessionsError: null,
    });
  },

  // Select a session and fetch its detail
  selectSession: (id: string) => {
    set({
      selectedSessionId: id,
      sessionDetail: null,
      sessionContextStats: null,
      sessionDetailError: null,
    });

    // Fetch detail for this session, passing the active tabId for per-tab data
    const state = get();
    const projectId = state.selectedProjectId;
    if (projectId) {
      const activeTabId = state.activeTabId ?? undefined;
      void state.fetchSessionDetail(projectId, id, activeTabId);
    } else {
      logger.warn('Cannot fetch session detail: no project selected');
    }
  },

  // Clear all selections
  clearSelection: () => {
    set({
      selectedProjectId: null,
      selectedSessionId: null,
      sessions: [],
      sessionDetail: null,
      sessionContextStats: null,
    });
  },

  // Refresh sessions list in place without loading states
  // Used for real-time updates when new sessions are added
  refreshSessionsInPlace: async (projectId: string) => {
    const currentState = get();
    // region CAC provider-scoped session lists
    const cliType: CliType = currentState.selectedCliType;

    // Only refresh if viewing this project
    if (currentState.selectedProjectId !== projectId) {
      return;
    }

    const refreshKey = buildSessionCacheKey(cliType, projectId);
    // endregion CAC
    const generation = (projectRefreshGeneration.get(refreshKey) ?? 0) + 1;
    projectRefreshGeneration.set(refreshKey, generation);

    try {
      const result = await api.getSessionsPaginated(
        projectId,
        null,
        20,
        {
          includeTotalCount: false,
          prefilterAll: false,
          metadataLevel: 'light',
        },
        cliType
      );

      // Drop stale responses from older in-flight refreshes
      // region CAC provider-scoped session lists
      if (projectRefreshGeneration.get(refreshKey) !== generation || get().selectedCliType !== cliType) {
        return;
      }
      // endregion CAC

      // Update sessions without loading state
      set({
        sessions: result.sessions,
        sessionsCursor: result.nextCursor,
        sessionsHasMore: result.hasMore,
        sessionsTotalCount: result.totalCount,
      });

      // region CAC provider-scoped session lists
      get()._sessionCache.set(refreshKey, {
        sessions: result.sessions,
        cursor: result.nextCursor,
        hasMore: result.hasMore,
        totalCount: result.totalCount,
        timestamp: Date.now(),
      });
      // endregion CAC
    } catch (error) {
      logger.error('refreshSessionsInPlace error:', error);
    }
  },

  // Toggle pin/unpin for a session (optimistic update)
  togglePinSession: async (sessionId: string) => {
    const state = get();
    const projectId = state.selectedProjectId;
    if (!projectId) return;

    const isPinned = state.pinnedSessionIds.includes(sessionId);
    const previousPinnedIds = state.pinnedSessionIds;

    // Optimistic: update UI immediately
    if (isPinned) {
      set({ pinnedSessionIds: previousPinnedIds.filter((id) => id !== sessionId) });
    } else {
      set({ pinnedSessionIds: [sessionId, ...previousPinnedIds] });
    }

    try {
      if (isPinned) {
        await api.config.unpinSession(projectId, sessionId);
      } else {
        await api.config.pinSession(projectId, sessionId);
      }
    } catch (error) {
      // Rollback on failure
      set({ pinnedSessionIds: previousPinnedIds });
      logger.error('togglePinSession error:', error);
    }
  },

  // Load pinned sessions from config for current project
  // Fetches missing pinned session data that may be beyond the paginated page
  loadPinnedSessions: async () => {
    const state = get();
    const projectId = state.selectedProjectId;
    // region CAC provider-scoped session lists
    const cliType: CliType = state.selectedCliType;
    // endregion CAC
    if (!projectId) {
      set({ pinnedSessionIds: [] });
      return;
    }

    try {
      const config = await api.config.get();
      const pins = config.sessions?.pinnedSessions?.[projectId] ?? [];
      const pinnedIds = pins.map((p) => p.sessionId);
      set({ pinnedSessionIds: pinnedIds });

      // Determine which pinned sessions are missing from the loaded sessions array
      const currentSessions = get().sessions;
      const loadedIds = new Set(currentSessions.map((s) => s.id));
      const missingIds = pinnedIds.filter((id) => !loadedIds.has(id));

      if (missingIds.length > 0) {
        const missingSessions = await api.getSessionsByIds(
          projectId,
          missingIds,
          {
            metadataLevel: 'light',
          },
          cliType
        );
        // region CAC provider-scoped session lists
        if (get().selectedCliType !== cliType) {
          return;
        }
        // endregion CAC
        if (missingSessions.length > 0) {
          // Re-read sessions in case they changed during the async call
          const latestSessions = get().sessions;
          const latestIds = new Set(latestSessions.map((s) => s.id));
          const toAppend = missingSessions.filter((s) => !latestIds.has(s.id));
          if (toAppend.length > 0) {
            set({ sessions: [...latestSessions, ...toAppend] });
          }
        }
      }
    } catch (error) {
      logger.error('loadPinnedSessions error:', error);
      set({ pinnedSessionIds: [] });
    }
  },

  // region CAC favorite sessions
  loadFavoriteSessions: async () => {
    set({ favoriteSessionsLoading: true, favoriteSessionsError: null });
    try {
      const favorites = await api.config.getFavoriteSessions();
      set({
        favoriteSessions: favorites.sort((a, b) => b.favoritedAt - a.favoritedAt),
        favoriteSessionsLoading: false,
      });
    } catch (error) {
      logger.error('loadFavoriteSessions error:', error);
      set({
        favoriteSessionsError:
          error instanceof Error ? error.message : 'Failed to load favorite sessions',
        favoriteSessionsLoading: false,
      });
    }
  },

  toggleFavoriteSession: async (session: Session, projectId?: string) => {
    const state = get();
    const targetProjectId = projectId ?? session.projectId ?? state.selectedProjectId;
    if (!targetProjectId) return;

    const cliType = state.selectedCliType;
    const favoriteInput = buildFavoriteInput(session, targetProjectId, cliType);
    const key = favoriteKey(favoriteInput);
    const previousFavorites = state.favoriteSessions;
    const isFavorite = previousFavorites.some((favorite) => favoriteKey(favorite) === key);

    if (isFavorite) {
      set({ favoriteSessions: previousFavorites.filter((favorite) => favoriteKey(favorite) !== key) });
    } else {
      set({
        favoriteSessions: [
          { ...favoriteInput, favoritedAt: Date.now() },
          ...previousFavorites.filter((favorite) => favoriteKey(favorite) !== key),
        ],
      });
    }

    try {
      if (isFavorite) {
        await api.config.unfavoriteSession(favoriteInput);
      } else {
        const saved = await api.config.favoriteSession(favoriteInput);
        set((current) => ({
          favoriteSessions: [
            saved,
            ...current.favoriteSessions.filter((favorite) => favoriteKey(favorite) !== key),
          ],
        }));
      }
    } catch (error) {
      set({ favoriteSessions: previousFavorites });
      logger.error('toggleFavoriteSession error:', error);
    }
  },

  removeFavoriteSession: async (favorite: FavoriteSessionEntry) => {
    const previousFavorites = get().favoriteSessions;
    const key = favoriteKey(favorite);
    set({ favoriteSessions: previousFavorites.filter((entry) => favoriteKey(entry) !== key) });

    try {
      await api.config.unfavoriteSession(favorite);
    } catch (error) {
      set({ favoriteSessions: previousFavorites });
      logger.error('removeFavoriteSession error:', error);
    }
  },

  refreshFavoriteSessions: async () => {
    const favorites = get().favoriteSessions;
    if (favorites.length === 0) return;

    set({ favoriteSessionsLoading: true, favoriteSessionsError: null });
    try {
      const refreshed: FavoriteSessionEntry[] = [];
      for (const favorite of favorites) {
        const sessions = await api.getSessionsByIds(
          favorite.projectId,
          [favorite.sessionId],
          { metadataLevel: 'light' },
          favorite.cliType
        );
        const session = sessions[0];
        if (!session) {
          refreshed.push({ ...favorite, unavailable: true });
          continue;
        }

        const updated = await api.config.updateFavoriteSession({
          ...favorite,
          ...buildFavoriteInput(session, favorite.projectId, favorite.cliType),
          favoritedAt: favorite.favoritedAt,
        });
        refreshed.push(updated);
      }

      set({
        favoriteSessions: refreshed.sort((a, b) => b.favoritedAt - a.favoritedAt),
        favoriteSessionsLoading: false,
      });
    } catch (error) {
      logger.error('refreshFavoriteSessions error:', error);
      set({
        favoriteSessionsError:
          error instanceof Error ? error.message : 'Failed to refresh favorite sessions',
        favoriteSessionsLoading: false,
      });
    }
  },

  openFavoriteSession: (favorite: FavoriteSessionEntry, options?: { forceNewTab?: boolean }) => {
    const state = get();
    if (favorite.unavailable) return;

    if (state.selectedCliType !== favorite.cliType && typeof state.setSelectedCliType === 'function') {
      state.setSelectedCliType(favorite.cliType);
    }

    set({
      selectedProjectId: favorite.projectId,
      activeProjectId: favorite.projectId,
      selectedSessionId: favorite.sessionId,
    });

    state.openTab(
      {
        type: 'session',
        sessionId: favorite.sessionId,
        projectId: favorite.projectId,
        label: favorite.label ?? 'Session',
      },
      options?.forceNewTab ? { forceNewTab: true } : { replaceActiveTab: true }
    );

    const activeTabId = get().activeTabId ?? undefined;
    void get().fetchSessionDetail(favorite.projectId, favorite.sessionId, activeTabId);
    void get().fetchSessionsInitial(favorite.projectId);
  },
  // endregion CAC

  // Set session sort mode
  setSessionSortMode: (mode: SessionSortMode) => {
    set({ sessionSortMode: mode });
  },

  // Toggle hide/unhide for a session (optimistic update)
  toggleHideSession: async (sessionId: string) => {
    const state = get();
    const projectId = state.selectedProjectId;
    if (!projectId) return;

    const isHidden = state.hiddenSessionIds.includes(sessionId);
    const previousHiddenIds = state.hiddenSessionIds;

    // Optimistic: update UI immediately
    if (isHidden) {
      set({ hiddenSessionIds: previousHiddenIds.filter((id) => id !== sessionId) });
    } else {
      set({ hiddenSessionIds: [sessionId, ...previousHiddenIds] });
    }

    try {
      if (isHidden) {
        await api.config.unhideSession(projectId, sessionId);
      } else {
        await api.config.hideSession(projectId, sessionId);
      }
    } catch (error) {
      // Rollback on failure
      set({ hiddenSessionIds: previousHiddenIds });
      logger.error('toggleHideSession error:', error);
    }
  },

  // Bulk hide sessions
  hideMultipleSessions: async (sessionIds: string[]) => {
    const state = get();
    const projectId = state.selectedProjectId;
    if (!projectId || sessionIds.length === 0) return;

    const previousHiddenIds = state.hiddenSessionIds;
    const existingSet = new Set(previousHiddenIds);
    const newIds = sessionIds.filter((id) => !existingSet.has(id));

    // Optimistic update
    set({ hiddenSessionIds: [...newIds, ...previousHiddenIds] });

    try {
      await api.config.hideSessions(projectId, sessionIds);
    } catch (error) {
      set({ hiddenSessionIds: previousHiddenIds });
      logger.error('hideMultipleSessions error:', error);
    }
  },

  // Bulk unhide sessions
  unhideMultipleSessions: async (sessionIds: string[]) => {
    const state = get();
    const projectId = state.selectedProjectId;
    if (!projectId || sessionIds.length === 0) return;

    const previousHiddenIds = state.hiddenSessionIds;
    const toRemove = new Set(sessionIds);

    // Optimistic update
    set({ hiddenSessionIds: previousHiddenIds.filter((id) => !toRemove.has(id)) });

    try {
      await api.config.unhideSessions(projectId, sessionIds);
    } catch (error) {
      set({ hiddenSessionIds: previousHiddenIds });
      logger.error('unhideMultipleSessions error:', error);
    }
  },

  // Load hidden sessions from config for current project
  loadHiddenSessions: async () => {
    const state = get();
    const projectId = state.selectedProjectId;
    if (!projectId) {
      set({ hiddenSessionIds: [] });
      return;
    }

    try {
      const config = await api.config.get();
      const hidden = config.sessions?.hiddenSessions?.[projectId] ?? [];
      const hiddenIds = hidden.map((h) => h.sessionId);
      set({ hiddenSessionIds: hiddenIds });
    } catch (error) {
      logger.error('loadHiddenSessions error:', error);
      set({ hiddenSessionIds: [] });
    }
  },

  // Toggle showing hidden sessions in sidebar
  toggleShowHiddenSessions: () => {
    set((prev) => ({ showHiddenSessions: !prev.showHiddenSessions }));
  },

  // Toggle one session's checkbox in sidebar multi-select
  toggleSidebarSessionSelection: (sessionId: string) => {
    set((prev) => {
      const selected = prev.sidebarSelectedSessionIds;
      if (selected.includes(sessionId)) {
        return { sidebarSelectedSessionIds: selected.filter((id) => id !== sessionId) };
      }
      return {
        sidebarSelectedSessionIds: [...selected, sessionId],
        sidebarMultiSelectActive: true,
      };
    });
  },

  // Clear all selections and exit multi-select mode
  clearSidebarSelection: () => {
    set({ sidebarSelectedSessionIds: [], sidebarMultiSelectActive: false });
  },

  // Enter/exit selection mode
  toggleSidebarMultiSelect: () => {
    set((prev) => {
      if (prev.sidebarMultiSelectActive) {
        return { sidebarMultiSelectActive: false, sidebarSelectedSessionIds: [] };
      }
      return { sidebarMultiSelectActive: true };
    });
  },

  // Bulk pin for multi-select
  pinMultipleSessions: async (sessionIds: string[]) => {
    const state = get();
    const projectId = state.selectedProjectId;
    if (!projectId || sessionIds.length === 0) return;

    const previousPinnedIds = state.pinnedSessionIds;
    const existingSet = new Set(previousPinnedIds);
    const newIds = sessionIds.filter((id) => !existingSet.has(id));

    // Optimistic update
    set({ pinnedSessionIds: [...newIds, ...previousPinnedIds] });

    try {
      // Pin each session individually (no bulk pin IPC)
      await Promise.all(newIds.map((sessionId) => api.config.pinSession(projectId, sessionId)));
    } catch (error) {
      set({ pinnedSessionIds: previousPinnedIds });
      logger.error('pinMultipleSessions error:', error);
    }
  },
});
