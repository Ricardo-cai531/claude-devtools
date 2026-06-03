/**
 * CLI slice - manages CLI provider selection and lazy loading.
 */

import { DEFAULT_CLI_TYPE, type CliType } from '@shared/types';
import { createLogger } from '@shared/utils/logger';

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
      const providers = await window.electronAPI.getProviders();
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
    set({
      projects: [],
      selectedProjectId: null,
      sessions: [],
      selectedSessionId: null,
      sessionDetail: null,
      repositoryGroups: [],
      selectedRepositoryId: null,
      selectedWorktreeId: null,
    });

    // Clear main-process caches for the new provider
    // This ensures stale DataCache entries and searchProjectCache are not reused
    void window.electronAPI.clearProviderCaches();

    // Fetch projects for the new provider
    // This will trigger a cascade: fetchProjects -> selectProject -> fetchSessions
    void state.fetchProjects();

    logger.info(`Switched CLI provider from ${previousType} to ${type}`);
  },
});
