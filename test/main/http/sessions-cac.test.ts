import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/main/http/index', () => ({}));

import { registerSessionRoutes } from '../../../src/main/http/sessions';

const projectIdCAC = '-tmp-codeagent-project';
const sessionIdCAC = 'session-1';

function createSessionCAC() {
  return {
    id: sessionIdCAC,
    projectId: projectIdCAC,
    projectPath: '/tmp/codeagent-project',
    createdAt: 1,
    updatedAt: 2,
    hasSubagents: false,
    messageCount: 1,
  };
}

function createServicesCAC() {
  const getSessionWithOptions = vi.fn().mockResolvedValue(createSessionCAC());
  const parseSession = vi.fn().mockImplementation(
    async (_projectId: string, _sessionId: string, cliType?: string) => ({
      messages:
        cliType === 'codeagent'
          ? [
              {
                type: 'user',
                content: 'CodeAgent web history',
                timestamp: new Date('2026-06-05T00:00:00.000Z'),
                uuid: 'message-1',
                parentUuid: null,
                isMeta: false,
              },
            ]
          : [],
      taskCalls: cliType === 'codeagent' ? [{ id: 'task-1', name: 'Task', input: {} }] : [],
      metrics: {
        durationMs: 0,
        totalTokens: cliType === 'codeagent' ? 10 : 0,
        inputTokens: 5,
        outputTokens: 5,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        messageCount: cliType === 'codeagent' ? 1 : 0,
      },
    })
  );
  const resolveSubagents = vi.fn().mockResolvedValue([]);
  const buildSessionDetail = vi.fn((session, messages, subagents) => ({
    session: { ...session, messageCount: messages.length, hasSubagents: subagents.length > 0 },
    messages,
    chunks:
      messages.length > 0
        ? [
            {
              id: 'chunk-1',
              type: 'user',
              timestamp: new Date('2026-06-05T00:00:00.000Z'),
              messages,
            },
          ]
        : [],
    processes: subagents,
    metrics: {
      durationMs: 0,
      totalTokens: messages.length > 0 ? 10 : 0,
      inputTokens: 5,
      outputTokens: 5,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
      messageCount: messages.length,
    },
  }));
  const dataCache = {
    get: vi.fn().mockReturnValue(undefined),
    set: vi.fn(),
  };

  const services = {
    projectScanner: {
      getFileSystemProvider: vi.fn().mockReturnValue({ type: 'local' }),
      getSessionWithOptions,
    },
    sessionParser: {
      parseSession,
    },
    subagentResolver: {
      resolveSubagents,
    },
    chunkBuilder: {
      buildSessionDetail,
    },
    dataCache,
  };

  return { services, getSessionWithOptions, parseSession, resolveSubagents, buildSessionDetail, dataCache };
}

describe('session HTTP routes cliType passthrough', () => {
  it('passes codeagent cliType through session detail metadata, parser, and subagent resolver', async () => {
    const app = Fastify();
    const { services, getSessionWithOptions, parseSession, resolveSubagents, dataCache } =
      createServicesCAC();
    registerSessionRoutes(app, services as never);

    try {
      const response = await app.inject({
        method: 'GET',
        url: `/api/projects/${encodeURIComponent(projectIdCAC)}/sessions/${sessionIdCAC}?cliType=codeagent`,
      });

      expect(response.statusCode).toBe(200);
      expect(getSessionWithOptions).toHaveBeenCalledWith(
        projectIdCAC,
        sessionIdCAC,
        { metadataLevel: 'deep' },
        'codeagent'
      );
      expect(parseSession).toHaveBeenCalledWith(projectIdCAC, sessionIdCAC, 'codeagent');
      expect(resolveSubagents).toHaveBeenCalledWith(
        projectIdCAC,
        sessionIdCAC,
        [{ id: 'task-1', name: 'Task', input: {} }],
        expect.any(Array),
        'codeagent'
      );
      expect(dataCache.get).toHaveBeenCalledWith(`codeagent:${projectIdCAC}/${sessionIdCAC}`);
    } finally {
      await app.close();
    }
  });

  it('returns chunks from HTTP session detail when cache starts empty', async () => {
    const app = Fastify();
    const { services, dataCache } = createServicesCAC();
    registerSessionRoutes(app, services as never);

    try {
      const response = await app.inject({
        method: 'GET',
        url: `/api/projects/${encodeURIComponent(projectIdCAC)}/sessions/${sessionIdCAC}?cliType=codeagent`,
      });
      const body = response.json();

      expect(dataCache.get).toHaveReturnedWith(undefined);
      expect(body.chunks).toHaveLength(1);
      expect(body.metrics.messageCount).toBe(1);
      expect(body.messages[0].content).toBe('CodeAgent web history');
    } finally {
      await app.close();
    }
  });

  it('does not fall back to the default provider when loading CodeAgent detail', async () => {
    const app = Fastify();
    const { services, buildSessionDetail } = createServicesCAC();
    registerSessionRoutes(app, services as never);

    try {
      const response = await app.inject({
        method: 'GET',
        url: `/api/projects/${encodeURIComponent(projectIdCAC)}/sessions/${sessionIdCAC}?cliType=codeagent`,
      });
      const body = response.json();

      expect(buildSessionDetail).toHaveBeenCalledWith(
        expect.objectContaining({ id: sessionIdCAC }),
        expect.arrayContaining([expect.objectContaining({ content: 'CodeAgent web history' })]),
        []
      );
      expect(body.chunks).not.toHaveLength(0);
    } finally {
      await app.close();
    }
  });
});
