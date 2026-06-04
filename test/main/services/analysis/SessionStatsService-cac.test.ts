import { describe, expect, it, vi } from 'vitest';

import { SessionStatsService } from '../../../../src/main/services/analysis/SessionStatsService-cac';

import type { ParsedMessage, Project, Session } from '../../../../src/main/types';
import type { ParsedSession } from '../../../../src/main/services/parsing/SessionParser';

const project: Project = {
  id: 'codeagent-project',
  path: 'D:/project/demo',
  name: 'demo',
  sessions: ['session-1'],
  createdAt: new Date('2026-06-01T00:00:00.000Z').getTime(),
  mostRecentSession: new Date('2026-06-04T10:00:00.000Z').getTime(),
};

const session: Session = {
  id: 'session-1',
  projectId: project.id,
  projectPath: project.path,
  createdAt: new Date('2026-06-04T09:00:00.000Z').getTime(),
  updatedAt: new Date('2026-06-04T10:00:00.000Z').getTime(),
  hasSubagents: true,
  messageCount: 3,
  isOngoing: true,
};

function message(partial: Partial<ParsedMessage>): ParsedMessage {
  return {
    uuid: partial.uuid ?? crypto.randomUUID(),
    parentUuid: null,
    type: partial.type ?? 'assistant',
    timestamp: partial.timestamp ?? new Date('2026-06-04T10:00:00.000Z'),
    content: partial.content ?? '',
    isSidechain: false,
    isMeta: false,
    toolCalls: partial.toolCalls ?? [],
    toolResults: partial.toolResults ?? [],
    model: partial.model,
  };
}

function parsedSession(): ParsedSession {
  const messages = [
    message({ type: 'user', content: 'hello' }),
    message({
      type: 'assistant',
      model: 'gpt-5',
      toolCalls: [{ id: 'tool-1', name: 'Bash', input: {}, isTask: false }],
    }),
    message({
      type: 'assistant',
      model: 'gpt-5',
      toolCalls: [{ id: 'task-1', name: 'Task', input: {}, isTask: true }],
    }),
  ];

  return {
    messages,
    metrics: {
      durationMs: 1000,
      totalTokens: 30,
      inputTokens: 10,
      outputTokens: 15,
      cacheReadTokens: 2,
      cacheCreationTokens: 3,
      messageCount: messages.length,
      costUsd: 0.012,
    },
    taskCalls: [messages[2].toolCalls[0]],
    byType: {
      user: [messages[0]],
      realUser: [messages[0]],
      internalUser: [],
      assistant: [messages[1], messages[2]],
      system: [],
      other: [],
    },
    sidechainMessages: [],
    mainMessages: messages,
  };
}

function createService() {
  const projectScanner = {
    scan: vi.fn().mockResolvedValue([project]),
    listSessions: vi.fn().mockResolvedValue([session]),
    getSessionPath: vi.fn().mockReturnValue('D:/project/demo/session-1.jsonl'),
    getFileSystemProvider: vi.fn().mockReturnValue({
      stat: vi.fn().mockResolvedValue({ mtimeMs: 100, size: 200 }),
    }),
  };
  const sessionParser = {
    parseSession: vi.fn().mockResolvedValue(parsedSession()),
  };
  const service = new SessionStatsService({
    projectScanner: projectScanner as never,
    sessionParser: sessionParser as never,
  });
  return { service, projectScanner, sessionParser };
}

describe('SessionStatsService-cac', () => {
  it('aggregates provider-scoped CodeAgent sessions', async () => {
    const { service, projectScanner, sessionParser } = createService();

    const stats = await service.getStats({
      cliType: 'codeagent',
      timeRange: { preset: 'all' },
    });

    expect(projectScanner.scan).toHaveBeenCalledWith('codeagent');
    expect(projectScanner.listSessions).toHaveBeenCalledWith(project.id, 'codeagent');
    expect(sessionParser.parseSession).toHaveBeenCalledWith(project.id, session.id, 'codeagent');
    expect(stats.metadata.cliType).toBe('codeagent');
    expect(stats.totals.sessions).toBe(1);
    expect(stats.totals.messages).toBe(3);
    expect(stats.totals.toolCalls).toBe(2);
    expect(stats.totals.subagents).toBe(1);
    expect(stats.totals.ongoingSessions).toBe(1);
    expect(stats.projects[0].projectName).toBe('demo');
    expect(stats.models[0].model).toBe('gpt-5');
    expect(stats.tools.map((tool) => tool.toolName)).toEqual(['Bash', 'Task']);
  });

  it('reuses cached aggregate results without reparsing unchanged sessions', async () => {
    const { service, sessionParser } = createService();

    const first = await service.getStats({ cliType: 'codeagent', timeRange: { preset: 'all' } });
    const second = await service.getStats({ cliType: 'codeagent', timeRange: { preset: 'all' } });

    expect(first.metadata.cacheHit).toBe(false);
    expect(second.metadata.cacheHit).toBe(true);
    expect(sessionParser.parseSession).toHaveBeenCalledTimes(1);
  });

  it('keeps provider cache entries isolated', async () => {
    const { service, sessionParser } = createService();

    await service.getStats({ cliType: 'codeagent', timeRange: { preset: 'all' } });
    service.clearCache('claude-code');
    await service.getStats({ cliType: 'codeagent', timeRange: { preset: 'all' } });

    expect(sessionParser.parseSession).toHaveBeenCalledTimes(1);

    service.clearCache('codeagent');
    await service.getStats({ cliType: 'codeagent', timeRange: { preset: 'all' } });

    expect(sessionParser.parseSession).toHaveBeenCalledTimes(2);
  });
});
