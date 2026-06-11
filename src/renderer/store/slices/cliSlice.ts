/**
 * CLI slice - manages CLI provider selection and lazy loading.
 */

import { DEFAULT_CLI_TYPE, type CliType } from '@shared/types';
import { createLogger } from '@shared/utils/logger';

// region CAC web access HTTP API parity
import { api } from '@renderer/api';
// endregion CAC

import type { AppState } from '../types';
import type { ProviderInfo } from '@shared/types';
import type { StateCreator } from 'zustand';

const logger = createLogger('Store:cli');

// =============================================================================
// Slice Interface
// =============================================================================

export interface CliSlice {
  // State
  selectedCliType: CliType;
  loadedProviders: Set<CliType>;
  availableProviders: ProviderInfo[];
  providersLoading: boolean;
  providersError: string | null;

  // Actions
  fetchProviders: () => Promise<void>;
  setSelectedCliType: (type: CliType) => void;
}

// =============================================================================
// Slice Creator
// =============================================================================

export const createCliSlice: StateCreator<AppState, [], [], CliSlice> = (set, get) => ({
  // Initial state
  selectedCliType: DEFAULT_CLI_TYPE,
  loadedProviders: new Set([DEFAULT_CLI_TYPE]), // Claude Code is always loaded
  availableProviders: [],
  providersLoading: false,
  providersError: null,

  // Fetch available providers from main process
  fetchProviders: async () => {
    set({ providersLoading: true, providersError: null });
    try {
      // region CAC web access HTTP API parity
      const providers = await api.getProviders();
      // endregion CAC
      set({ availableProviders: providers, providersLoading: false });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch providers';
      logger.error('fetchProviders error:', error);
      set({ providersError: errorMessage, providersLoading: false });
    }
  },

  // Set selected CLI type and trigger project reload if needed
  setSelectedCliType: (type: CliType) => {
    const state = get();
    const previousType = state.selectedCliType;

    // No change - skip
    if (previousType === type) {
      return;
    }

    // Update selected type
    set({ selectedCliType: type });

    // Check if this provider has been loaded before
    const isNewProvider = !state.loadedProviders.has(type);

    // Mark provider as loaded
    const newLoadedProviders = new Set(state.loadedProviders);
    newLoadedProviders.add(type);
    set({ loadedProviders: newLoadedProviders });

    // Reset project/session state when switching providers
    // This ensures we don't show stale data from a different provider
    // region CAC provider switching state isolation
    set({
      projects: [],
      projectsLoading: false,
      projectsError: null,
      selectedProjectId: null,
      sessions: [],
      sessionsLoading: false,
      sessionsLoadingMore: false,
      sessionsError: null,
      selectedSessionId: null,
      sessionDetail: null,
      sessionDetailLoading: false,
      sessionDetailError: null,
      conversationLoading: false,
      repositoryGroups: [],
      repositoryGroupsLoading: false,
      repositoryGroupsError: null,
      selectedRepositoryId: null,
      selectedWorktreeId: null,
      activeProjectId: null,
      openTabs: [],
      activeTabId: null,
      selectedTabIds: [],
      tabSessionData: {},
      currentSubagentDetail: null,
      drillDownStack: [],
      conversation: null,
      visibleAIGroupId: null,
      selectedAIGroup: null,
      sessionClaudeMdStats: null,
      sessionContextStats: null,
      // region CAC local session statistics
      sessionStats: null,
      sessionStatsLoading: false,
      sessionStatsError: null,
      sessionStatsStale: true,
      sessionStatsCliType: type,
      // endregion CAC
      _sessionCache: new Map(),
      paneLayout: {
        panes: [
          {
            id: 'pane-default',
            tabs: [],
            activeTabId: null,
            selectedTabIds: [],
            widthFraction: 1,
          },
        ],
        focusedPaneId: 'pane-default',
      },
    });

    // Clear main-process caches for the new provider
    // This ensures stale DataCache entries and searchProjectCache are not reused
    // region CAC web access HTTP API parity
    void api.clearProviderCaches();
    // endregion CAC
    // endregion CAC

    // Fetch projects for the new provider
    // This will trigger a cascade once the user selects a project/repository.
    if (state.viewMode === 'grouped') {
      void get().fetchRepositoryGroups();
    } else {
      void get().fetchProjects();
    }

    logger.info(`Switched CLI provider from ${previousType} to ${type}`);
  },
});
