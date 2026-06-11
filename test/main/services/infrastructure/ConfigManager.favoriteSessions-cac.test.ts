// region CAC favorite sessions
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ConfigManager } from '../../../../src/main/services/infrastructure/ConfigManager';

describe('ConfigManager favorite sessions', () => {
  let tempDir: string | null = null;

  function tempConfigPath(): string {
    tempDir = mkdtempSync(join(tmpdir(), 'favorite-sessions-config-'));
    return join(tempDir, 'config.json');
  }

  afterEach(() => {
    ConfigManager.resetInstance();
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('adds favoriteSessions when loading an existing config without the field', async () => {
    const configPath = tempConfigPath();
    writeFileSync(
      configPath,
      JSON.stringify({
        sessions: {
          pinnedSessions: {
            projectA: [{ sessionId: 'session-1', pinnedAt: 1 }],
          },
          hiddenSessions: {},
        },
      })
    );

    const manager = await ConfigManager.initializeInstance(configPath);

    expect(manager.getConfig().sessions.favoriteSessions).toEqual([]);
    expect(manager.getConfig().sessions.pinnedSessions.projectA).toEqual([
      { sessionId: 'session-1', pinnedAt: 1 },
    ]);
  });

  it('deduplicates favorite sessions by provider project and session', async () => {
    const manager = await ConfigManager.initializeInstance(tempConfigPath());

    manager.favoriteSession({
      sessionId: 'session-1',
      projectId: 'project-1',
      cliType: 'codeagent',
      label: 'First label',
      favoritedAt: 100,
    });
    manager.favoriteSession({
      sessionId: 'session-1',
      projectId: 'project-1',
      cliType: 'codeagent',
      label: 'Second label',
      favoritedAt: 200,
    });

    expect(manager.getFavoriteSessions()).toEqual([
      expect.objectContaining({
        sessionId: 'session-1',
        projectId: 'project-1',
        cliType: 'codeagent',
        label: 'Second label',
        favoritedAt: 200,
      }),
    ]);
  });

  it('updates and removes favorite sessions without changing pinned sessions', async () => {
    const manager = await ConfigManager.initializeInstance(tempConfigPath());
    manager.pinSession('project-1', 'session-1');
    manager.favoriteSession({
      sessionId: 'session-1',
      projectId: 'project-1',
      cliType: 'claude-code',
      label: 'Initial',
      favoritedAt: 100,
    });

    manager.updateFavoriteSession({
      sessionId: 'session-1',
      projectId: 'project-1',
      cliType: 'claude-code',
      label: 'Updated',
      unavailable: true,
    });
    expect(manager.getFavoriteSessions()[0]).toEqual(
      expect.objectContaining({ label: 'Updated', unavailable: true, favoritedAt: 100 })
    );

    manager.unfavoriteSession({
      sessionId: 'session-1',
      projectId: 'project-1',
      cliType: 'claude-code',
    });

    expect(manager.getFavoriteSessions()).toEqual([]);
    expect(manager.getConfig().sessions.pinnedSessions['project-1']).toHaveLength(1);
  });
});
// endregion CAC
