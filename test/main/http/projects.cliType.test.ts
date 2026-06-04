import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';

import { registerProjectRoutes } from '../../../src/main/http/projects';

import type { HttpServices } from '../../../src/main/http';

describe('project HTTP routes cliType passthrough', () => {
  it('passes codeagent cliType from GET /api/projects query to projectScanner.scan', async () => {
    const app = Fastify();
    const scan = vi.fn().mockResolvedValue([
      {
        id: 'codeagent-project',
        name: 'CodeAgent Project',
        path: '/workspace/codeagent-project',
        sessions: [],
        createdAt: 1,
      },
    ]);
    const services = {
      projectScanner: {
        scan,
        scanWithWorktreeGrouping: vi.fn().mockResolvedValue([]),
        listWorktreeSessions: vi.fn().mockResolvedValue([]),
      },
    } as unknown as HttpServices;

    registerProjectRoutes(app, services);

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/projects?cliType=codeagent',
      });

      expect(response.statusCode).toBe(200);
      expect(scan).toHaveBeenCalledWith('codeagent');
      expect(response.json()).toEqual([
        {
          id: 'codeagent-project',
          name: 'CodeAgent Project',
          path: '/workspace/codeagent-project',
          sessions: [],
          createdAt: 1,
        },
      ]);
    } finally {
      await app.close();
    }
  });
});
