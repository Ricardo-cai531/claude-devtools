// region CAC favorite sessions
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import Fastify from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfigManager } from '../../../src/main/services/infrastructure/ConfigManager';

vi.mock('electron-updater', () => ({
  default: {
    autoUpdater: {
      on: vi.fn(),
      checkForUpdates: vi.fn(),
      downloadUpdate: vi.fn(),
      quitAndInstall: vi.fn(),
    },
  },
}));

describe('config favorite session HTTP routes', () => {
  let tempDir: string | null = null;

  async function createApp() {
    tempDir = mkdtempSync(join(tmpdir(), 'favorite-sessions-http-'));
    await ConfigManager.initializeInstance(join(tempDir, 'config.json'));
    vi.resetModules();
    const { registerConfigRoutes } = await import('../../../src/main/http/config');
    const app = Fastify();
    registerConfigRoutes(app);
    return app;
  }

  afterEach(() => {
    ConfigManager.resetInstance();
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('rejects invalid favorite session payloads', async () => {
    const app = await createApp();
    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/config/favorite-session',
        payload: { projectId: 'project-1', sessionId: 'session-1', cliType: 'bogus' },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        success: false,
        error: 'CLI provider is required and must be valid',
      });
    } finally {
      await app.close();
    }
  });

  it('adds lists and removes favorite sessions', async () => {
    const app = await createApp();
    try {
      const addResponse = await app.inject({
        method: 'POST',
        url: '/api/config/favorite-session',
        payload: {
          projectId: 'project-1',
          sessionId: 'session-1',
          cliType: 'codeagent',
          label: 'Favorite',
          favoritedAt: 123,
        },
      });
      expect(addResponse.json()).toEqual({
        success: true,
        data: expect.objectContaining({
          projectId: 'project-1',
          sessionId: 'session-1',
          cliType: 'codeagent',
          label: 'Favorite',
          favoritedAt: 123,
        }),
      });

      const listResponse = await app.inject({
        method: 'GET',
        url: '/api/config/favorite-sessions',
      });
      expect(listResponse.json()).toEqual({
        success: true,
        data: [expect.objectContaining({ sessionId: 'session-1' })],
      });

      const removeResponse = await app.inject({
        method: 'POST',
        url: '/api/config/unfavorite-session',
        payload: {
          projectId: 'project-1',
          sessionId: 'session-1',
          cliType: 'codeagent',
        },
      });
      expect(removeResponse.json()).toEqual({ success: true });

      const emptyResponse = await app.inject({
        method: 'GET',
        url: '/api/config/favorite-sessions',
      });
      expect(emptyResponse.json()).toEqual({ success: true, data: [] });
    } finally {
      await app.close();
    }
  });
});
// endregion CAC
