/**
 * HTTP-based implementation of ElectronAPI for browser mode.
 *
 * Replaces Electron IPC with fetch() for request/response and
 * EventSource (SSE) for real-time events. Allows the renderer
 * to run in a regular browser connected to an HTTP server.
 */

import type {
  AppConfig,
  ClaudeMdFileInfo,
  ClaudeRootFolderSelection,
  ClaudeRootInfo,
  ConfigAPI,
  ContextInfo,
  ConversationGroup,
  ElectronAPI,
  FavoriteSessionEntry,
  FavoriteSessionIdentity,
  FavoriteSessionInput,
  FileChangeEvent,
  FindSessionByIdResult,
  FindSessionsByPartialIdResult,
  HttpServerAPI,
  HttpServerStatus,
  MemoryIndex,
  MemoryOpenResult,
  MemoryReadFileResult,
  NotificationsAPI,
  NotificationTrigger,
  OpenTarget,
  OpenTargetId,
  PaginatedSessionsResult,
  Project,
  ProviderInfo,
  RepositoryGroup,
  SearchSessionsResult,
  Session,
  SessionAPI,
  SessionDetail,
  SessionMetrics,
  // region CAC local session statistics
  SessionStatsFilters,
  SessionStatsResponse,
  // endregion CAC
  SessionsByIdsOptions,
  SessionsPaginationOptions,
  SshAPI,
  SshConfigHostEntry,
  SshConnectionConfig,
  SshConnectionStatus,
  SshLastConnection,
  SubagentDetail,
  TriggerTestResult,
  UpdaterAPI,
  WaterfallData,
  WslClaudeRootCandidate,
} from '@shared/types';
import type { AgentConfig } from '@shared/types/api';
// region CAC provider-aware HTTP cliType passthrough
import type { CliType } from '@shared/types/cliProvider';
// endregion CAC

export class HttpAPIClient implements ElectronAPI {
  private baseUrl: string;
  private eventSource: EventSource | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- event callbacks have varying signatures
  private eventListeners = new Map<string, Set<(...args: any[]) => void>>();

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.initEventSource();
  }

  // ---------------------------------------------------------------------------
  // SSE event infrastructure
  // ---------------------------------------------------------------------------

  private initEventSource(): void {
    this.eventSource = new EventSource(`${this.baseUrl}/api/events`);
    this.eventSource.onopen = () => console.log('[HttpAPIClient] SSE connected');
    this.eventSource.onerror = () => {
      // Auto-reconnect is built into EventSource
      console.warn('[HttpAPIClient] SSE connection error, will reconnect...');
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- event callbacks have varying signatures
  private addEventListener(channel: string, callback: (...args: any[]) => void): () => void {
    if (!this.eventListeners.has(channel)) {
      this.eventListeners.set(channel, new Set());
      // Register SSE listener for this channel once
      this.eventSource?.addEventListener(channel, ((event: MessageEvent) => {
        const data: unknown = JSON.parse(event.data as string);
        const listeners = this.eventListeners.get(channel);
        listeners?.forEach((cb) => cb(data));
      }) as EventListener);
    }
    this.eventListeners.get(channel)!.add(callback);

    return () => {
      this.eventListeners.get(channel)?.delete(callback);
    };
  }

  // ---------------------------------------------------------------------------
  // HTTP helpers
  // ---------------------------------------------------------------------------

  /**
   * JSON reviver that converts ISO 8601 date strings back to Date objects.
   * Electron IPC preserves Date instances via structured clone, but HTTP JSON
   * serialization turns them into strings. This restores them so that
   * `.getTime()` and other Date methods work in the renderer.
   */
  // eslint-disable-next-line security/detect-unsafe-regex -- anchored pattern with bounded quantifier; no backtracking risk
  private static readonly ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z?$/;

  private static reviveDates(_key: string, value: unknown): unknown {
    if (typeof value === 'string' && HttpAPIClient.ISO_DATE_RE.test(value)) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) return d;
    }
    return value;
  }

  private async parseJson<T>(res: Response): Promise<T> {
    const text = await res.text();
    // region CAC web runtime UI initialization
    const trimmed = text.trimStart();
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
      throw new Error(
        `HTTP API returned HTML instead of JSON from ${this.baseUrl}. Check that the browser is using the Claude DevTools API port, not only the renderer page port.`
      );
    }
    // endregion CAC
    if (!res.ok) {
      // region CAC web runtime UI initialization
      let parsedError: string | undefined;
      try {
        const parsed = JSON.parse(text) as { error?: string };
        parsedError = parsed.error;
      } catch {
        parsedError = text;
      }
      throw new Error(parsedError || `HTTP ${res.status}`);
      // endregion CAC
    }
    return JSON.parse(text, (key, value) => HttpAPIClient.reviveDates(key, value)) as T;
  }

  private async get<T>(path: string): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, { signal: controller.signal });
      return this.parseJson<T>(res);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async post<T>(path: string, body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      return this.parseJson<T>(res);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async del<T>(path: string, body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      return this.parseJson<T>(res);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async put<T>(path: string, body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      return this.parseJson<T>(res);
    } finally {
      clearTimeout(timeout);
    }
  }

  // ---------------------------------------------------------------------------
  // Core session/project APIs
  // ---------------------------------------------------------------------------

  getAppVersion = (): Promise<string> => this.get<string>('/api/version');

  getProviders = (): Promise<ProviderInfo[]> => this.get<ProviderInfo[]>('/api/providers');

  // region CAC provider-aware HTTP cliType passthrough
  clearProviderCaches = (): Promise<void> => this.post<void>('/api/clear-provider-caches');

  getSessionStats = (filters: Partial<SessionStatsFilters>): Promise<SessionStatsResponse | null> => {
    const params = new URLSearchParams();
    if (filters.cliType) params.set('cliType', filters.cliType);
    if (filters.timeRange?.preset) params.set('preset', filters.timeRange.preset);
    if (filters.timeRange?.start) params.set('start', filters.timeRange.start);
    if (filters.timeRange?.end) params.set('end', filters.timeRange.end);
    if (filters.projectIds?.length) params.set('projectIds', filters.projectIds.join(','));
    if (filters.models?.length) params.set('models', filters.models.join(','));
    if (filters.tools?.length) params.set('tools', filters.tools.join(','));
    return this.get<SessionStatsResponse | null>(`/api/stats/session-summary?${params}`);
  };

  /** Append cliType query param if provided and not claude-code */
  private withCliType(basePath: string, cliType?: string): string {
    if (cliType && cliType !== 'claude-code') {
      const sep = basePath.includes('?') ? '&' : '?';
      return `${basePath}${sep}cliType=${encodeURIComponent(cliType)}`;
    }
    return basePath;
  }

  getProjects = (cliType?: CliType): Promise<Project[]> =>
    this.get<Project[]>(this.withCliType('/api/projects', cliType));

  getSessions = (projectId: string, cliType?: CliType): Promise<Session[]> =>
    this.get<Session[]>(
      this.withCliType(`/api/projects/${encodeURIComponent(projectId)}/sessions`, cliType)
    );

  getSessionsPaginated = (
    projectId: string,
    cursor: string | null,
    limit?: number,
    options?: SessionsPaginationOptions,
    cliType?: CliType
  ): Promise<PaginatedSessionsResult> => {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    if (limit) params.set('limit', String(limit));
    if (options?.includeTotalCount === false) params.set('includeTotalCount', 'false');
    if (options?.prefilterAll === false) params.set('prefilterAll', 'false');
    if (options?.metadataLevel) params.set('metadataLevel', options.metadataLevel);
    const qs = params.toString();
    const encodedId = encodeURIComponent(projectId);
    const path = `/api/projects/${encodedId}/sessions-paginated`;
    const fullPath = qs ? `${path}?${qs}` : path;
    return this.get<PaginatedSessionsResult>(this.withCliType(fullPath, cliType));
  };

  searchSessions = (
    projectId: string,
    query: string,
    maxResults?: number,
    cliType?: CliType
  ): Promise<SearchSessionsResult> => {
    const params = new URLSearchParams({ q: query });
    if (maxResults) params.set('maxResults', String(maxResults));
    return this.get<SearchSessionsResult>(
      this.withCliType(`/api/projects/${encodeURIComponent(projectId)}/search?${params}`, cliType)
    );
  };

  searchAllProjects = (
    query: string,
    maxResults?: number,
    cliType?: CliType
  ): Promise<SearchSessionsResult> => {
    const params = new URLSearchParams({ q: query });
    if (maxResults) params.set('maxResults', String(maxResults));
    return this.get<SearchSessionsResult>(this.withCliType(`/api/search?${params}`, cliType));
  };

  findSessionById = (sessionId: string, cliType?: CliType): Promise<FindSessionByIdResult> =>
    this.get<FindSessionByIdResult>(
      this.withCliType(`/api/sessions/${encodeURIComponent(sessionId)}/locate`, cliType)
    );

  findSessionsByPartialId = (
    fragment: string,
    cliType?: CliType
  ): Promise<FindSessionsByPartialIdResult> =>
    this.get<FindSessionsByPartialIdResult>(
      this.withCliType(`/api/sessions/search-by-id/${encodeURIComponent(fragment)}`, cliType)
    );

  getSessionDetail = (
    projectId: string,
    sessionId: string,
    knownFingerprint?: string,
    cliType?: CliType
  ): Promise<SessionDetail | null> =>
    this.get<SessionDetail | null>(
      this.withCliType(
        `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}`,
        cliType
      )
    );

  getSessionMetrics = (
    projectId: string,
    sessionId: string,
    cliType?: CliType
  ): Promise<SessionMetrics | null> =>
    this.get<SessionMetrics | null>(
      this.withCliType(
        `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}/metrics`,
        cliType
      )
    );

  getWaterfallData = (
    projectId: string,
    sessionId: string,
    cliType?: CliType
  ): Promise<WaterfallData | null> =>
    this.get<WaterfallData | null>(
      this.withCliType(
        `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}/waterfall`,
        cliType
      )
    );

  getSubagentDetail = (
    projectId: string,
    sessionId: string,
    subagentId: string,
    cliType?: CliType
  ): Promise<SubagentDetail | null> =>
    this.get<SubagentDetail | null>(
      this.withCliType(
        `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}/subagents/${encodeURIComponent(subagentId)}`,
        cliType
      )
    );

  getSessionGroups = (
    projectId: string,
    sessionId: string,
    cliType?: CliType
  ): Promise<ConversationGroup[]> =>
    this.get<ConversationGroup[]>(
      this.withCliType(
        `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}/groups`,
        cliType
      )
    );

  getSessionsByIds = (
    projectId: string,
    sessionIds: string[],
    options?: SessionsByIdsOptions,
    cliType?: CliType
  ): Promise<Session[]> =>
    this.post<Session[]>(
      this.withCliType(`/api/projects/${encodeURIComponent(projectId)}/sessions-by-ids`, cliType),
      {
        sessionIds,
        metadataLevel: options?.metadataLevel,
      }
    );

  // ---------------------------------------------------------------------------
  // Repository grouping
  // ---------------------------------------------------------------------------

  getRepositoryGroups = (cliType?: CliType): Promise<RepositoryGroup[]> =>
    this.get<RepositoryGroup[]>(this.withCliType('/api/repository-groups', cliType));

  getWorktreeSessions = (worktreeId: string, cliType?: CliType): Promise<Session[]> =>
    this.get<Session[]>(
      this.withCliType(`/api/worktrees/${encodeURIComponent(worktreeId)}/sessions`, cliType)
    );
  // endregion CAC

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  validatePath = (
    relativePath: string,
    projectPath: string
  ): Promise<{ exists: boolean; isDirectory?: boolean }> =>
    this.post<{ exists: boolean; isDirectory?: boolean }>('/api/validate/path', {
      relativePath,
      projectPath,
    });

  validateMentions = (
    mentions: { type: 'path'; value: string }[],
    projectPath: string
  ): Promise<Record<string, boolean>> =>
    this.post<Record<string, boolean>>('/api/validate/mentions', { mentions, projectPath });

  // ---------------------------------------------------------------------------
  // CLAUDE.md reading
  // ---------------------------------------------------------------------------

  readClaudeMdFiles = (projectRoot: string): Promise<Record<string, ClaudeMdFileInfo>> =>
    this.post<Record<string, ClaudeMdFileInfo>>('/api/read-claude-md', { projectRoot });

  readDirectoryClaudeMd = (dirPath: string): Promise<ClaudeMdFileInfo> =>
    this.post<ClaudeMdFileInfo>('/api/read-directory-claude-md', { dirPath });

  readMentionedFile = (
    absolutePath: string,
    projectRoot: string,
    maxTokens?: number
  ): Promise<ClaudeMdFileInfo | null> =>
    this.post<ClaudeMdFileInfo | null>('/api/read-mentioned-file', {
      absolutePath,
      projectRoot,
      maxTokens,
    });

  // ---------------------------------------------------------------------------
  // Agent config reading
  // ---------------------------------------------------------------------------

  readAgentConfigs = (projectRoot: string): Promise<Record<string, AgentConfig>> =>
    this.post<Record<string, AgentConfig>>('/api/read-agent-configs', { projectRoot });

  // ---------------------------------------------------------------------------
  // Notifications (nested API)
  // ---------------------------------------------------------------------------

  notifications: NotificationsAPI = {
    get: (options) =>
      this.get(
        `/api/notifications?${new URLSearchParams(
          options
            ? {
                limit: String(options.limit ?? 20),
                offset: String(options.offset ?? 0),
              }
            : {}
        )}`
      ),
    markRead: (id) => this.post(`/api/notifications/${encodeURIComponent(id)}/read`),
    markAllRead: () => this.post('/api/notifications/read-all'),
    delete: (id) => this.del(`/api/notifications/${encodeURIComponent(id)}`),
    clear: () => this.del('/api/notifications'),
    getUnreadCount: () => this.get('/api/notifications/unread-count'),
    // IPC signature: (event: unknown, error: unknown) => void
    onNew: (callback) =>
      this.addEventListener('notification:new', (data: unknown) => callback(null, data)),
    // IPC signature: (event: unknown, payload: { total; unreadCount }) => void
    onUpdated: (callback) =>
      this.addEventListener('notification:updated', (data: unknown) =>
        callback(null, data as { total: number; unreadCount: number })
      ),
    // IPC signature: (event: unknown, data: unknown) => void
    onClicked: (callback) =>
      this.addEventListener('notification:clicked', (data: unknown) => callback(null, data)),
  };

  // ---------------------------------------------------------------------------
  // Config (nested API)
  // ---------------------------------------------------------------------------

  config: ConfigAPI = {
    get: async (): Promise<AppConfig> => {
      const result = await this.get<{ success: boolean; data?: AppConfig; error?: string }>(
        '/api/config'
      );
      if (!result.success) throw new Error(result.error ?? 'Failed to get config');
      return result.data!;
    },
    update: async (section: string, data: object): Promise<AppConfig> => {
      const result = await this.post<{ success: boolean; data?: AppConfig; error?: string }>(
        '/api/config/update',
        { section, data }
      );
      if (!result.success) throw new Error(result.error ?? 'Failed to update config');
      return result.data!;
    },
    addIgnoreRegex: async (pattern: string): Promise<AppConfig> => {
      await this.post('/api/config/ignore-regex', { pattern });
      return this.config.get();
    },
    removeIgnoreRegex: async (pattern: string): Promise<AppConfig> => {
      await this.del('/api/config/ignore-regex', { pattern });
      return this.config.get();
    },
    addIgnoreRepository: async (repositoryId: string): Promise<AppConfig> => {
      await this.post('/api/config/ignore-repository', { repositoryId });
      return this.config.get();
    },
    removeIgnoreRepository: async (repositoryId: string): Promise<AppConfig> => {
      await this.del('/api/config/ignore-repository', { repositoryId });
      return this.config.get();
    },
    snooze: async (minutes: number): Promise<AppConfig> => {
      await this.post('/api/config/snooze', { minutes });
      return this.config.get();
    },
    clearSnooze: async (): Promise<AppConfig> => {
      await this.post('/api/config/clear-snooze');
      return this.config.get();
    },
    addTrigger: async (trigger): Promise<AppConfig> => {
      await this.post('/api/config/triggers', trigger);
      return this.config.get();
    },
    updateTrigger: async (triggerId: string, updates): Promise<AppConfig> => {
      await this.put(`/api/config/triggers/${encodeURIComponent(triggerId)}`, updates);
      return this.config.get();
    },
    removeTrigger: async (triggerId: string): Promise<AppConfig> => {
      await this.del(`/api/config/triggers/${encodeURIComponent(triggerId)}`);
      return this.config.get();
    },
    getTriggers: async (): Promise<NotificationTrigger[]> => {
      const result = await this.get<{ success: boolean; data?: NotificationTrigger[] }>(
        '/api/config/triggers'
      );
      return result.data ?? [];
    },
    testTrigger: async (trigger: NotificationTrigger): Promise<TriggerTestResult> => {
      const result = await this.post<{
        success: boolean;
        data?: TriggerTestResult;
        error?: string;
      }>(`/api/config/triggers/${encodeURIComponent(trigger.id)}/test`, trigger);
      if (!result.success) throw new Error(result.error ?? 'Failed to test trigger');
      return result.data!;
    },
    selectFolders: async (): Promise<string[]> => {
      // region CAC web folder configuration
      const selectedPath = window.prompt(
        'Enter an absolute folder path on the machine running Claude DevTools:'
      );
      if (!selectedPath) return [];
      const result = await this.post<{ success: boolean; data?: string[]; error?: string }>(
        '/api/config/select-folders',
        { path: selectedPath }
      );
      if (!result.success) throw new Error(result.error ?? 'Failed to validate folder path');
      return result.data ?? [];
      // endregion CAC
    },
    // region CAC web runtime UI initialization
    selectClaudeRootFolder: async (path?: string): Promise<ClaudeRootFolderSelection | null> => {
      // region CAC web folder configuration
      const selectedPath =
        path ??
        window.prompt('Enter the absolute Claude root path on the machine running Claude DevTools:');
      if (!selectedPath) return null;
      const result = await this.post<{
        success: boolean;
        data?: ClaudeRootFolderSelection | null;
        error?: string;
      }>('/api/config/select-claude-root-folder', { path: selectedPath });
      if (!result.success) throw new Error(result.error ?? 'Failed to validate Claude root path');
      return result.data ?? null;
      // endregion CAC
    },
    // endregion CAC
    getClaudeRootInfo: async (): Promise<ClaudeRootInfo> => {
      // region CAC web folder configuration
      const result = await this.get<{ success: boolean; data?: ClaudeRootInfo; error?: string }>(
        '/api/config/claude-root-info'
      );
      if (!result.success) throw new Error(result.error ?? 'Failed to get Claude root info');
      return result.data!;
      // endregion CAC
    },
    findWslClaudeRoots: async (): Promise<WslClaudeRootCandidate[]> => {
      // region CAC web folder configuration
      const result = await this.get<{
        success: boolean;
        data?: WslClaudeRootCandidate[];
        error?: string;
      }>('/api/config/wsl-claude-roots');
      if (!result.success) throw new Error(result.error ?? 'Failed to get WSL Claude roots');
      return result.data ?? [];
      // endregion CAC
    },
    openInEditor: async (): Promise<void> => {
      console.warn('[HttpAPIClient] openInEditor is not available in browser mode');
    },
    pinSession: (projectId: string, sessionId: string): Promise<void> =>
      this.post('/api/config/pin-session', { projectId, sessionId }),
    unpinSession: (projectId: string, sessionId: string): Promise<void> =>
      this.post('/api/config/unpin-session', { projectId, sessionId }),
    // region CAC favorite sessions
    getFavoriteSessions: (): Promise<FavoriteSessionEntry[]> =>
      this.get('/api/config/favorite-sessions'),
    favoriteSession: (entry: FavoriteSessionInput): Promise<FavoriteSessionEntry> =>
      this.post('/api/config/favorite-session', entry),
    unfavoriteSession: (identity: FavoriteSessionIdentity): Promise<void> =>
      this.post('/api/config/unfavorite-session', identity),
    updateFavoriteSession: (entry: FavoriteSessionInput): Promise<FavoriteSessionEntry> =>
      this.post('/api/config/update-favorite-session', entry),
    // endregion CAC
    hideSession: (projectId: string, sessionId: string): Promise<void> =>
      this.post('/api/config/hide-session', { projectId, sessionId }),
    unhideSession: (projectId: string, sessionId: string): Promise<void> =>
      this.post('/api/config/unhide-session', { projectId, sessionId }),
    hideSessions: (projectId: string, sessionIds: string[]): Promise<void> =>
      this.post('/api/config/hide-sessions', { projectId, sessionIds }),
    unhideSessions: (projectId: string, sessionIds: string[]): Promise<void> =>
      this.post('/api/config/unhide-sessions', { projectId, sessionIds }),
  };

  // ---------------------------------------------------------------------------
  // Session navigation
  // ---------------------------------------------------------------------------

  session: SessionAPI = {
    scrollToLine: (sessionId: string, lineNumber: number): Promise<void> =>
      this.post('/api/session/scroll-to-line', { sessionId, lineNumber }),
  };

  // ---------------------------------------------------------------------------
  // Zoom (browser fallbacks)
  // ---------------------------------------------------------------------------

  getZoomFactor = async (): Promise<number> => 1.0;

  onZoomFactorChanged = (_callback: (zoomFactor: number) => void): (() => void) => {
    // No-op in browser mode — zoom is managed by the browser itself
    return () => {};
  };

  // ---------------------------------------------------------------------------
  // File change events (via SSE)
  // ---------------------------------------------------------------------------

  onFileChange = (callback: (event: FileChangeEvent) => void): (() => void) =>
    this.addEventListener('file-change', callback);

  onTodoChange = (callback: (event: FileChangeEvent) => void): (() => void) =>
    this.addEventListener('todo-change', callback);

  // No-op in browser mode — Ctrl+R refresh is Electron-only
  onSessionRefresh = (_callback: () => void): (() => void) => {
    return () => {};
  };

  // ---------------------------------------------------------------------------
  // Shell operations (browser fallbacks)
  // ---------------------------------------------------------------------------

  openPath = async (
    _targetPath: string,
    _projectRoot?: string
  ): Promise<{ success: boolean; error?: string }> => {
    console.warn('[HttpAPIClient] openPath is not available in browser mode');
    return { success: false, error: 'Not available in browser mode' };
  };

  openExternal = async (url: string): Promise<{ success: boolean; error?: string }> => {
    window.open(url, '_blank');
    return { success: true };
  };

  windowControls = {
    minimize: async (): Promise<void> => {},
    maximize: async (): Promise<void> => {},
    close: async (): Promise<void> => {},
    isMaximized: async (): Promise<boolean> => false,
    relaunch: async (): Promise<void> => {},
  };

  // ---------------------------------------------------------------------------
  // Updater (browser no-ops)
  // ---------------------------------------------------------------------------

  updater: UpdaterAPI = {
    check: async (): Promise<void> => {
      console.warn('[HttpAPIClient] updater not available in browser mode');
    },
    download: async (): Promise<void> => {
      console.warn('[HttpAPIClient] updater not available in browser mode');
    },
    install: async (): Promise<void> => {
      console.warn('[HttpAPIClient] updater not available in browser mode');
    },
    onStatus: (_callback): (() => void) => {
      return () => {};
    },
  };

  // ---------------------------------------------------------------------------
  // SSH
  // ---------------------------------------------------------------------------

  ssh: SshAPI = {
    connect: (config: SshConnectionConfig): Promise<SshConnectionStatus> =>
      this.post('/api/ssh/connect', config),
    disconnect: (): Promise<SshConnectionStatus> => this.post('/api/ssh/disconnect'),
    getState: (): Promise<SshConnectionStatus> => this.get('/api/ssh/state'),
    test: (config: SshConnectionConfig): Promise<{ success: boolean; error?: string }> =>
      this.post('/api/ssh/test', config),
    getConfigHosts: async (): Promise<SshConfigHostEntry[]> => {
      const result = await this.get<{ success: boolean; data?: SshConfigHostEntry[] }>(
        '/api/ssh/config-hosts'
      );
      return result.data ?? [];
    },
    resolveHost: async (alias: string): Promise<SshConfigHostEntry | null> => {
      const result = await this.post<{
        success: boolean;
        data?: SshConfigHostEntry | null;
      }>('/api/ssh/resolve-host', { alias });
      return result.data ?? null;
    },
    saveLastConnection: (config: SshLastConnection): Promise<void> =>
      this.post('/api/ssh/save-last-connection', config),
    getLastConnection: async (): Promise<SshLastConnection | null> => {
      const result = await this.get<{ success: boolean; data?: SshLastConnection | null }>(
        '/api/ssh/last-connection'
      );
      return result.data ?? null;
    },
    // IPC signature: (event: unknown, status: SshConnectionStatus) => void
    onStatus: (callback): (() => void) =>
      this.addEventListener('ssh:status', (data: unknown) =>
        callback(null, data as SshConnectionStatus)
      ),
  };

  // ---------------------------------------------------------------------------
  // Context API
  // ---------------------------------------------------------------------------

  context = {
    list: (): Promise<ContextInfo[]> => this.get<ContextInfo[]>('/api/contexts'),
    // region CAC web access HTTP API parity
    getActive: async (): Promise<string> => {
      const result = await this.get<{ contextId: string }>('/api/contexts/active');
      return result.contextId;
    },
    // endregion CAC
    switch: (contextId: string): Promise<{ contextId: string }> =>
      this.post<{ contextId: string }>('/api/contexts/switch', { contextId }),
    onChanged: (callback: (event: unknown, data: ContextInfo) => void): (() => void) =>
      this.addEventListener('context:changed', (data: unknown) =>
        callback(null, data as ContextInfo)
      ),
  };

  // Memory API — standalone mode supports the read paths + copy-path; opener
  // dispatch is no-op (no display). All endpoints exist on the HTTP server.
  memory: ElectronAPI['memory'] = {
    hasMemory: (projectId: string): Promise<boolean> =>
      this.get<boolean>(`/api/memory/has?projectId=${encodeURIComponent(projectId)}`),
    getIndex: (projectId: string): Promise<MemoryIndex | null> =>
      this.get<MemoryIndex | null>(`/api/memory/index?projectId=${encodeURIComponent(projectId)}`),
    readFile: (projectId: string, fileName: string): Promise<MemoryReadFileResult> =>
      this.get<MemoryReadFileResult>(
        `/api/memory/file?projectId=${encodeURIComponent(projectId)}&file=${encodeURIComponent(fileName)}`
      ),
    listAvailableOpeners: (): Promise<OpenTarget[]> =>
      // Standalone server has no display — only copy-path makes sense.
      Promise.resolve([
        {
          id: 'copy-path',
          label: 'Copy path',
          iconName: 'clipboard',
          shortcutKey: '⌘⇧C',
          available: true,
        },
      ]),
    openIn: (
      _projectId: string,
      _fileName: string | null,
      _targetId: OpenTargetId
    ): Promise<MemoryOpenResult> =>
      Promise.resolve({ success: false, error: 'Open-in is unsupported in standalone mode' }),
    copyPath: (projectId: string, fileName: string | null): Promise<MemoryOpenResult> =>
      this.post<MemoryOpenResult>('/api/memory/copy-path', { projectId, fileName }),
    onChanged:
      (_callback: (event: { projectId: string }) => void): (() => void) =>
      // No file-watching push from HTTP server in v1 — return a no-op unsubscribe.
      (): void => {},
  };

  // HTTP Server API — in browser mode, server is already running (we're using it)
  httpServer: HttpServerAPI = {
    start: (): Promise<HttpServerStatus> =>
      Promise.resolve({ running: true, port: parseInt(new URL(this.baseUrl).port, 10) }),
    stop: (): Promise<HttpServerStatus> => {
      console.warn('[HttpAPIClient] Cannot stop HTTP server from browser mode');
      return Promise.resolve({ running: true, port: parseInt(new URL(this.baseUrl).port, 10) });
    },
    getStatus: (): Promise<HttpServerStatus> =>
      Promise.resolve({ running: true, port: parseInt(new URL(this.baseUrl).port, 10) }),
  };
}
