import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { OpenCodeSessionStoreCac } from '../../../../src/main/services/opencode/OpenCodeSessionStore-cac';

async function makeTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'opencode-store-'));
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  await fs.promises.writeFile(filePath, JSON.stringify(value, null, 2), 'utf8');
}

describe('OpenCodeSessionStoreCac', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => fs.promises.rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it('loads migrated legacy JSON sessions, messages, parts, todos-compatible metadata', async () => {
    const dir = await makeTempDir();
    tempDirs.push(dir);

    await writeJson(path.join(dir, 'storage', 'session', 'project', 'ses_parent.json'), {
      id: 'ses_parent',
      projectID: 'prj_1',
      directory: '/workspace/app',
      title: 'Parent session',
      version: '1.3.17',
      time: { created: 1000, updated: 5000 },
      tokens: { input: 10, output: 20, reasoning: 3, cache: { read: 4, write: 5 } },
      cost: 0.12,
    });
    await writeJson(path.join(dir, 'storage', 'session', 'project', 'ses_child.json'), {
      id: 'ses_child',
      projectID: 'prj_1',
      parentID: 'ses_parent',
      directory: '/workspace/app',
      title: 'Child session',
      agent: 'reviewer',
      version: '1.3.17',
      time: { created: 2000, updated: 4000 },
    });
    await writeJson(path.join(dir, 'storage', 'message', 'ses_parent', 'msg_user.json'), {
      id: 'msg_user',
      sessionID: 'ses_parent',
      role: 'user',
      time: { created: 1000 },
    });
    await writeJson(path.join(dir, 'storage', 'part', 'msg_user', 'part_text.json'), {
      id: 'part_text',
      sessionID: 'ses_parent',
      messageID: 'msg_user',
      type: 'text',
      text: 'please review',
      time: { created: 1000 },
    });
    await writeJson(path.join(dir, 'storage', 'message', 'ses_parent', 'msg_assistant.json'), {
      id: 'msg_assistant',
      sessionID: 'ses_parent',
      role: 'assistant',
      providerID: 'anthropic',
      modelID: 'claude-sonnet',
      time: { created: 1500 },
      tokens: { input: 10, output: 20, cache: { read: 4, write: 5 } },
    });
    await writeJson(path.join(dir, 'storage', 'part', 'msg_assistant', 'part_subtask.json'), {
      id: 'part_subtask',
      sessionID: 'ses_parent',
      messageID: 'msg_assistant',
      type: 'subtask',
      prompt: 'review implementation',
      description: 'Review implementation',
      agent: 'reviewer',
      time: { created: 1500 },
    });

    const store = new OpenCodeSessionStoreCac();
    store.setDataPathOverride(dir);

    const projects = await store.listProjects();
    expect(projects).toHaveLength(1);
    expect(projects[0].id).toBe('-workspace-app');
    expect(projects[0].sessions).toEqual(['ses_parent', 'ses_child']);

    const sessions = await store.listSessions(projects[0].id);
    const parentSession = sessions.find((session) => session.id === 'ses_parent');
    expect(parentSession?.firstMessage).toBe('Parent session');
    expect(parentSession?.contextConsumption).toBe(42);
    expect(parentSession?.hasSubagents).toBe(true);

    const messages = await store.getParsedMessages(projects[0].id, 'ses_parent');
    expect(messages).toHaveLength(2);
    expect(messages[0].content).toBe('please review');
    expect(messages[1].toolCalls[0]).toMatchObject({
      id: 'part_subtask',
      name: 'Task',
      isTask: true,
      taskSubagentType: 'reviewer',
    });

    const childProcesses = await store.listChildProcesses(projects[0].id, 'ses_parent');
    expect(childProcesses).toHaveLength(1);
    expect(childProcesses[0]).toMatchObject({
      id: 'ses_child',
      description: 'Review implementation',
      subagentType: 'reviewer',
    });
  });

  it('loads SQLite sessions when node:sqlite is available', async () => {
    let sqlite: { DatabaseSync: new (location: string) => any };
    try {
      sqlite = (await import('node:sqlite')) as unknown as { DatabaseSync: new (location: string) => any };
    } catch {
      return;
    }

    const dir = await makeTempDir();
    tempDirs.push(dir);
    const dbPath = path.join(dir, 'opencode.db');
    const db = new sqlite.DatabaseSync(dbPath);
    try {
      db.exec(`
        CREATE TABLE session (
          id TEXT PRIMARY KEY,
          project_id TEXT NOT NULL,
          workspace_id TEXT,
          parent_id TEXT,
          slug TEXT NOT NULL,
          directory TEXT NOT NULL,
          path TEXT,
          title TEXT NOT NULL,
          version TEXT NOT NULL,
          agent TEXT,
          model TEXT,
          cost REAL NOT NULL DEFAULT 0,
          tokens_input INTEGER NOT NULL DEFAULT 0,
          tokens_output INTEGER NOT NULL DEFAULT 0,
          tokens_reasoning INTEGER NOT NULL DEFAULT 0,
          tokens_cache_read INTEGER NOT NULL DEFAULT 0,
          tokens_cache_write INTEGER NOT NULL DEFAULT 0,
          time_created INTEGER NOT NULL,
          time_updated INTEGER NOT NULL,
          time_compacting INTEGER,
          time_archived INTEGER
        );
        CREATE TABLE message (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          time_created INTEGER NOT NULL,
          time_updated INTEGER NOT NULL,
          data TEXT NOT NULL
        );
        CREATE TABLE part (
          id TEXT PRIMARY KEY,
          message_id TEXT NOT NULL,
          session_id TEXT NOT NULL,
          time_created INTEGER NOT NULL,
          time_updated INTEGER NOT NULL,
          data TEXT NOT NULL
        );
        CREATE TABLE todo (
          session_id TEXT NOT NULL,
          content TEXT NOT NULL,
          status TEXT NOT NULL,
          priority TEXT NOT NULL,
          position INTEGER NOT NULL,
          time_created INTEGER NOT NULL,
          time_updated INTEGER NOT NULL
        );
      `);
      db.prepare(
        `INSERT INTO session
        (id, project_id, slug, directory, title, version, model, cost, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, time_created, time_updated)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        'ses_sql',
        'prj_sql',
        'sql',
        '/workspace/sql',
        'SQL session',
        '1.3.17',
        JSON.stringify({ id: 'gpt-5', providerID: 'openai' }),
        0.5,
        11,
        22,
        3,
        4,
        5,
        1000,
        2000
      );
      db.prepare('INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?)').run(
        'msg_sql',
        'ses_sql',
        1000,
        1000,
        JSON.stringify({ role: 'assistant', providerID: 'openai', modelID: 'gpt-5' })
      );
      db.prepare('INSERT INTO part (id, message_id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?, ?)').run(
        'part_tool',
        'msg_sql',
        'ses_sql',
        1000,
        1000,
        JSON.stringify({ type: 'tool', callID: 'call_1', tool: 'bash', state: { input: { command: 'ls' } } })
      );
      db.prepare('INSERT INTO todo (session_id, content, status, priority, position, time_created, time_updated) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        'ses_sql',
        'Check output',
        'completed',
        'medium',
        0,
        1000,
        1100
      );
    } finally {
      db.close();
    }

    const store = new OpenCodeSessionStoreCac();
    store.setDataPathOverride(dir);

    const projects = await store.listProjects();
    expect(projects[0].id).toBe('-workspace-sql');

    const sessions = await store.listSessions(projects[0].id);
    expect(sessions[0]).toMatchObject({
      id: 'ses_sql',
      firstMessage: 'SQL session',
      contextConsumption: 45,
      messageCount: 1,
    });
    expect(sessions[0].todoData).toEqual([
      expect.objectContaining({ content: 'Check output', status: 'completed' }),
    ]);

    const messages = await store.getParsedMessages(projects[0].id, 'ses_sql');
    expect(messages[0].model).toBe('openai/gpt-5');
    expect(messages[0].toolCalls[0]).toMatchObject({ id: 'call_1', name: 'bash' });
  });
});
