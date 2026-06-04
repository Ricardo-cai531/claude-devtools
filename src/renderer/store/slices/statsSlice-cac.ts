import { api } from '@renderer/api';
import type {
  SessionStatsFilters,
  SessionStatsRangePreset,
  SessionStatsResponse,
  SessionStatsTimeRange,
} from '@shared/types';
import { createLogger } from '@shared/utils/logger';

import type { AppState } from '../types';
import type { StateCreator } from 'zustand';

const logger = createLogger('Store:stats');

export interface StatsSlice {
  sessionStats: SessionStatsResponse | null;
  sessionStatsLoading: boolean;
  sessionStatsError: string | null;
  sessionStatsRange: SessionStatsTimeRange;
  sessionStatsStale: boolean;
  sessionStatsCliType: string | null;
  setSessionStatsRange: (range: SessionStatsTimeRange) => void;
  fetchSessionStats: (filters?: Partial<SessionStatsFilters>) => Promise<void>;
  markSessionStatsStale: () => void;
}

export const createStatsSlice: StateCreator<AppState, [], [], StatsSlice> = (set, get) => ({
  sessionStats: null,
  sessionStatsLoading: false,
  sessionStatsError: null,
  sessionStatsRange: { preset: 'last-7-days' },
  sessionStatsStale: false,
  sessionStatsCliType: null,

  setSessionStatsRange: (range: SessionStatsTimeRange) => {
    set({ sessionStatsRange: range, sessionStatsStale: true });
  },

  fetchSessionStats: async (filters?: Partial<SessionStatsFilters>) => {
    const state = get();
    const cliType = filters?.cliType ?? state.selectedCliType;
    const timeRange = filters?.timeRange ?? state.sessionStatsRange;
    set({
      sessionStatsLoading: true,
      sessionStatsError: null,
      sessionStatsCliType: cliType,
    });

    try {
      const stats = await api.getSessionStats({
        ...filters,
        cliType,
        timeRange,
      });
      set({
        sessionStats: stats,
        sessionStatsLoading: false,
        sessionStatsError: stats ? null : 'Failed to load session statistics',
        sessionStatsStale: false,
        sessionStatsCliType: cliType,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load session statistics';
      logger.error('fetchSessionStats error:', error);
      set({
        sessionStatsLoading: false,
        sessionStatsError: message,
        sessionStatsStale: true,
        sessionStatsCliType: cliType,
      });
    }
  },

  markSessionStatsStale: () => {
    set({ sessionStatsStale: true });
  },
});

export const STATS_RANGE_OPTIONS: { label: string; value: SessionStatsRangePreset }[] = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: 'last-7-days' },
  { label: '30 days', value: 'last-30-days' },
  { label: 'Custom', value: 'custom' },
  { label: 'All', value: 'all' },
];
