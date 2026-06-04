// region CAC provider switching store tests
// CLI slice tests cover provider switching behavior.
// endregion CAC
/**
 * Unit tests for cliSlice - Zustand store slice for CLI provider selection.
 *
 * Tests: initial state, setSelectedCliType, fetchProviders, loadedProviders tracking.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { installMockElectronAPI, type MockElectronAPI } from '../../mocks/electronAPI';
import { createCliSlice } from '../../../src/renderer/store/slices/cliSlice';
import type { AppState } from '../../../src/renderer/store/types';

// =============================================================================
// Test Helpers
// =============================================================================

interface TestState {
  selectedCliType: string;
  loadedProviders: Set<string>;
  availableProviders: { id: string; displayName: string }[];
  providersLoading: boolean;
  providersError: string | null;
  projects: unknown[];
  selectedProjectId: string | null;
  sessions: unknown[];
  selectedSessionId: string | null;
  sessionDetail: unknown;
  repositoryGroups: unknown[];
  selectedRepositoryId: string | null;
  selectedWorktreeId: string | null;
  fetchProjects: ReturnType<typeof vi.fn>;
  openTabs: unknown[];
  activeTabId: string | null;
  selectedTabIds: string[];
  activeProjectId: string | null;
  tabSessionData: Record<string, unknown>;
  _sessionCache: Map<string, unknown>;
  paneLayout: {
    panes: Array<{
      id: string;
      tabs: unknown[];
      activeTabId: string | null;
      selectedTabIds: string[];
      widthFraction: number;
    }>;
    focusedPaneId: string;
  };
}

function createCliTestStore() {
  const fetchProjectsMock = vi.fn().mockResolvedValue(undefined);

  const baseState: TestState = {
    selectedCliType: 'claude-code',
    loadedProviders: new Set(['claude-code']),
    availableProviders: [],
    providersLoading: false,
    providersError: null,
    projects: [],
    selectedProjectId: null,
    sessions: [],
    selectedSessionId: null,
    sessionDetail: null,
    repositoryGroups: [],
    selectedRepositoryId: null,
    selectedWorktreeId: null,
    fetchProjects: fetchProjectsMock,
    openTabs: [],
    activeTabId: null,
    selectedTabIds: [],
    activeProjectId: null,
    tabSessionData: {},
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
  };

  const get = () => baseState as unknown as AppState;
  const set = (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => {
    const update = typeof partial === 'function' ? partial(baseState as AppState) : partial;
    Object.assign(baseState, update);
  };

  const slice = createCliSlice(set as any, get as any, {} as AppState);

  return { getState: () => baseState, slice, fetchProjectsMock };
}

// =============================================================================
// Tests
// =============================================================================

describe('cliSlice', () => {
  let mockAPI: MockElectronAPI;

  beforeEach(() => {
    mockAPI = installMockElectronAPI();
    // Add getProviders to the mock
    (window as any).electronAPI.getProviders =
      mockAPI.getProviders ?? vi.fn().mockResolvedValue([]);
    // Add clearProviderCaches to the mock
    (window as any).electronAPI.clearProviderCaches = vi.fn().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('initial state', () => {
    it('should have claude-code as default selectedCliType', () => {
      const { getState } = createCliTestStore();
      expect(getState().selectedCliType).toBe('claude-code');
    });

    it('should have claude-code in loadedProviders initially', () => {
      const { getState } = createCliTestStore();
      expect(getState().loadedProviders.has('claude-code')).toBe(true);
    });

    it('should have empty availableProviders initially', () => {
      const { getState } = createCliTestStore();
      expect(getState().availableProviders).toEqual([]);
    });

    it('should not be loading initially', () => {
      const { getState } = createCliTestStore();
      expect(getState().providersLoading).toBe(false);
    });

    it('should have no error initially', () => {
      const { getState } = createCliTestStore();
      expect(getState().providersError).toBeNull();
    });
  });

  describe('setSelectedCliType', () => {
    it('should update selectedCliType', () => {
      const { slice, getState } = createCliTestStore();
      slice.setSelectedCliType('codeagent');
      expect(getState().selectedCliType).toBe('codeagent');
    });

    it('should add the new provider to loadedProviders', () => {
      const { slice, getState } = createCliTestStore();
      slice.setSelectedCliType('codeagent');
      expect(getState().loadedProviders.has('codeagent')).toBe(true);
    });

    it('should still have claude-code in loadedProviders after switching', () => {
      const { slice, getState } = createCliTestStore();
      slice.setSelectedCliType('codeagent');
      expect(getState().loadedProviders.has('claude-code')).toBe(true);
    });

    it('should not change state when setting same type', () => {
      const { slice, getState, fetchProjectsMock } = createCliTestStore();
      slice.setSelectedCliType('claude-code');
      // fetchProjects should NOT be called when type is same
      expect(fetchProjectsMock).not.toHaveBeenCalled();
    });

    it('should trigger fetchProjects when switching provider', () => {
      const { slice, fetchProjectsMock } = createCliTestStore();
      slice.setSelectedCliType('codeagent');
      expect(fetchProjectsMock).toHaveBeenCalled();
    });

    it('should reset projects and sessions when switching provider', () => {
      const { slice, getState } = createCliTestStore();
      // Set some data first
      getState().projects = [{ id: '1' }] as any;
      getState().sessions = [{ id: 's1' }] as any;
      getState().selectedProjectId = '1';

      slice.setSelectedCliType('codeagent');

      expect(getState().projects).toEqual([]);
      expect(getState().sessions).toEqual([]);
      expect(getState().selectedProjectId).toBeNull();
    });

    it('should reset tabs and provider-scoped session cache when switching provider', () => {
      const { slice, getState } = createCliTestStore();
      getState().openTabs = [{ id: 'tab-1' }] as any;
      getState().activeTabId = 'tab-1';
      getState().selectedTabIds = ['tab-1'];
      getState().activeProjectId = 'project-1';
      getState().tabSessionData = { 'tab-1': { sessionDetail: {} } };
      getState()._sessionCache.set('claude-code:project-1', {});

      slice.setSelectedCliType('codeagent');

      expect(getState().openTabs).toEqual([]);
      expect(getState().activeTabId).toBeNull();
      expect(getState().selectedTabIds).toEqual([]);
      expect(getState().activeProjectId).toBeNull();
      expect(getState().tabSessionData).toEqual({});
      expect(getState()._sessionCache.size).toBe(0);
      expect(getState().paneLayout.panes[0].tabs).toEqual([]);
    });
  });

  describe('fetchProviders', () => {
    it('should fetch providers from electronAPI', async () => {
      const mockProviders = [
        { id: 'claude-code', displayName: 'Claude Code' },
        { id: 'codeagent', displayName: 'CodeAgent' },
      ];
      (window as any).electronAPI.getProviders = vi.fn().mockResolvedValue(mockProviders);

      const { slice, getState } = createCliTestStore();
      await slice.fetchProviders();

      expect(getState().availableProviders).toEqual(mockProviders);
      expect(getState().providersLoading).toBe(false);
    });

    it('should set loading state during fetch', async () => {
      let resolveFetch: (value: unknown) => void;
      const fetchPromise = new Promise((resolve) => {
        resolveFetch = resolve;
      });
      (window as any).electronAPI.getProviders = vi.fn().mockReturnValue(fetchPromise);

      const { slice, getState } = createCliTestStore();
      const fetchResult = slice.fetchProviders();

      // Loading should be true during fetch
      expect(getState().providersLoading).toBe(true);

      resolveFetch!([{ id: 'claude-code', displayName: 'Claude Code' }]);
      await fetchResult;

      expect(getState().providersLoading).toBe(false);
    });

    it('should set error on fetch failure', async () => {
      (window as any).electronAPI.getProviders = vi.fn().mockRejectedValue(new Error('IPC failed'));

      const { slice, getState } = createCliTestStore();
      await slice.fetchProviders();

      expect(getState().providersError).toBe('IPC failed');
      expect(getState().providersLoading).toBe(false);
    });

    it('should clear error on new fetch attempt', async () => {
      (window as any).electronAPI.getProviders = vi
        .fn()
        .mockRejectedValueOnce(new Error('First fail'))
        .mockResolvedValueOnce([{ id: 'claude-code', displayName: 'Claude Code' }]);

      const { slice, getState } = createCliTestStore();

      // First attempt fails
      await slice.fetchProviders();
      expect(getState().providersError).toBe('First fail');

      // Second attempt succeeds and clears error
      await slice.fetchProviders();
      expect(getState().providersError).toBeNull();
    });
  });
});
