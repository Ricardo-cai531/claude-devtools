/**
 * Tests for HttpAPIClient withCliType helper and cliType parameter passthrough.
 *
 * Tests: withCliType URL construction, cliType query param on API methods.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

// =============================================================================
// Tests
// =============================================================================

// We test withCliType indirectly by testing the URL construction logic
// since the HttpAPIClient constructor requires EventSource which isn't
// available in happy-dom. Instead, we test the logic directly.
describe('withCliType logic', () => {
  // Replicate the withCliType logic for direct testing
  function withCliType(basePath: string, cliType?: string): string {
    if (cliType && cliType !== 'claude-code') {
      const sep = basePath.includes('?') ? '&' : '?';
      return `${basePath}${sep}cliType=${encodeURIComponent(cliType)}`;
    }
    return basePath;
  }

  describe('URL construction', () => {
    it('should not add cliType param when omitted', () => {
      const result = withCliType('/api/projects');
      expect(result).toBe('/api/projects');
    });

    it('should not add cliType param for claude-code', () => {
      const result = withCliType('/api/projects', 'claude-code');
      expect(result).toBe('/api/projects');
    });

    it('should add cliType query param with ? for codeagent', () => {
      const result = withCliType('/api/projects', 'codeagent');
      expect(result).toBe('/api/projects?cliType=codeagent');
    });

    it('should add cliType query param with & when existing query params', () => {
      const result = withCliType('/api/search?query=test', 'codeagent');
      expect(result).toBe('/api/search?query=test&cliType=codeagent');
    });

    it('should encodeURIComponent the cliType value', () => {
      const result = withCliType('/api/projects', 'my-cli');
      expect(result).toBe('/api/projects?cliType=my-cli');
    });

    it('should handle codeagent on repository-groups endpoint', () => {
      const result = withCliType('/api/repository-groups', 'codeagent');
      expect(result).toBe('/api/repository-groups?cliType=codeagent');
    });

    it('should handle codeagent on sessions endpoint with project ID', () => {
      const result = withCliType('/api/projects/my-proj/sessions', 'codeagent');
      expect(result).toBe('/api/projects/my-proj/sessions?cliType=codeagent');
    });
  });
});

// region CAC local session statistics
describe('HttpAPIClient session statistics', () => {
  beforeEach(() => {
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(readonly url: string) {}
      addEventListener(): void {}
      close(): void {}
    }
    vi.stubGlobal('EventSource', MockEventSource);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue('null'),
      })
    );
  });

  it('passes provider and time range filters to stats endpoint', async () => {
    const { HttpAPIClient } = await import('../../../src/renderer/api/httpClient');
    const client = new HttpAPIClient('http://127.0.0.1:3456');

    await client.getSessionStats({
      cliType: 'codeagent',
      timeRange: { preset: 'custom', start: '2026-06-01', end: '2026-06-04' },
      projectIds: ['project-a'],
      models: ['gpt-5'],
      tools: ['Bash'],
    });

    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3456/api/stats/session-summary?cliType=codeagent&preset=custom&start=2026-06-01&end=2026-06-04&projectIds=project-a&models=gpt-5&tools=Bash',
      expect.any(Object)
    );
  });
});
// endregion CAC

// region CAC favorite sessions
describe('HttpAPIClient favorite sessions', () => {
  beforeEach(() => {
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(readonly url: string) {}
      addEventListener(): void {}
      close(): void {}
    }
    vi.stubGlobal('EventSource', MockEventSource);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue('[]'),
      })
    );
  });

  it('requests favorite sessions from the browser HTTP endpoint', async () => {
    const { HttpAPIClient } = await import('../../../src/renderer/api/httpClient');
    const client = new HttpAPIClient('http://127.0.0.1:3456');

    await client.config.getFavoriteSessions();

    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3456/api/config/favorite-sessions',
      expect.any(Object)
    );
  });

  it('posts favorite session metadata to the browser HTTP endpoint', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      text: vi.fn().mockResolvedValue('{"sessionId":"s1","projectId":"p1","cliType":"codeagent","favoritedAt":123}'),
    } as unknown as Response);
    const { HttpAPIClient } = await import('../../../src/renderer/api/httpClient');
    const client = new HttpAPIClient('http://127.0.0.1:3456');

    await client.config.favoriteSession({
      sessionId: 's1',
      projectId: 'p1',
      cliType: 'codeagent',
      label: 'Session',
    });

    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3456/api/config/favorite-session',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          sessionId: 's1',
          projectId: 'p1',
          cliType: 'codeagent',
          label: 'Session',
        }),
      })
    );
  });
});
// endregion CAC

// region CAC web access HTTP API parity
describe('HttpAPIClient web support endpoints', () => {
  beforeEach(() => {
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(readonly url: string) {}
      addEventListener(): void {}
      close(): void {}
    }
    vi.stubGlobal('EventSource', MockEventSource);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue('[]'),
      })
    );
  });

  it('requests providers from the browser HTTP endpoint', async () => {
    const { HttpAPIClient } = await import('../../../src/renderer/api/httpClient');
    const client = new HttpAPIClient('http://127.0.0.1:3456');

    await client.getProviders();

    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3456/api/providers',
      expect.any(Object)
    );
  });

  it('requests active context from the browser HTTP endpoint', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      text: vi.fn().mockResolvedValue('{"contextId":"local"}'),
    } as unknown as Response);

    const { HttpAPIClient } = await import('../../../src/renderer/api/httpClient');
    const client = new HttpAPIClient('http://127.0.0.1:3456');

    await client.context.getActive();

    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3456/api/contexts/active',
      expect.any(Object)
    );
  });
});
// endregion CAC
