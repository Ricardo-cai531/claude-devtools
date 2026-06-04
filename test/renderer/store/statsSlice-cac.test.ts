import { beforeEach, describe, expect, it, vi } from 'vitest';

import { installMockElectronAPI } from '../../mocks/electronAPI';
import { createStatsSlice } from '../../../src/renderer/store/slices/statsSlice-cac';

import type { AppState } from '../../../src/renderer/store/types';
import type { SessionStatsResponse } from '../../../src/shared/types';

function createStatsResponse(cliType: 'claude-code' | 'codeagent'): SessionStatsResponse {
  return {
    filters: {
      cliType,
      timeRange: { preset: 'last-7-days', start: null, end: null, granularity: 'day' },
      projectIds: [],
      models: [],
      tools: [],
    },
    totals: {
      sessions: 1,
      messages: 2,
      userMessages: 1,
      assistantMessages: 1,
      toolCalls: 0,
      inputTokens: 1,
      outputTokens: 1,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
      totalTokens: 2,
      estimatedCostUsd: 0,
      subagents: 0,
      ongoingSessions: 0,
      unknownTokenSessions: 0,
      erroredSessions: 0,
      lastActivityAt: null,
    },
    buckets: [],
    projects: [],
    models: [],
    tools: [],
    metadata: {
      cliType,
      generatedAt: new Date().toISOString(),
      cacheHit: false,
      scannedProjects: 1,
      scannedSessions: 1,
      skippedSessions: 0,
      warnings: [],
    },
  };
}

function createStatsTestStore(selectedCliType: 'claude-code' | 'codeagent' = 'codeagent') {
  const state: Partial<AppState> = { selectedCliType };
  const get = () => state as AppState;
  const set = (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => {
    const update = typeof partial === 'function' ? partial(state as AppState) : partial;
    Object.assign(state, update);
  };
  const slice = createStatsSlice(set as never, get as never, {} as AppState);
  Object.assign(state, slice);
  return { state: state as AppState, slice };
}

describe('statsSlice-cac', () => {
  beforeEach(() => {
    installMockElectronAPI();
  });

  it('loads CodeAgent statistics through the API', async () => {
    const response = createStatsResponse('codeagent');
    window.electronAPI.getSessionStats = vi.fn().mockResolvedValue(response);
    const { state, slice } = createStatsTestStore('codeagent');

    await slice.fetchSessionStats();

    expect(window.electronAPI.getSessionStats).toHaveBeenCalledWith({
      cliType: 'codeagent',
      timeRange: { preset: 'last-7-days' },
    });
    expect(state.sessionStats).toBe(response);
    expect(state.sessionStatsCliType).toBe('codeagent');
    expect(state.sessionStatsLoading).toBe(false);
    expect(state.sessionStatsError).toBeNull();
  });

  it('stores errors as recoverable state', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    window.electronAPI.getSessionStats = vi.fn().mockRejectedValue(new Error('boom'));
    const { state, slice } = createStatsTestStore();

    await slice.fetchSessionStats();

    expect(state.sessionStatsError).toBe('boom');
    expect(state.sessionStatsStale).toBe(true);
    errorSpy.mockRestore();
  });

  it('marks statistics stale when range changes', () => {
    const { state, slice } = createStatsTestStore();

    slice.setSessionStatsRange({ preset: 'today' });

    expect(state.sessionStatsRange).toEqual({ preset: 'today' });
    expect(state.sessionStatsStale).toBe(true);
  });
});
