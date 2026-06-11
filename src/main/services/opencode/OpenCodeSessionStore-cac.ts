// CAC: OpenCode SQLite/legacy session reader.

import * as fs from 'fs';
import * as path from 'path';

import { encodePath } from '@main/utils/pathDecoder';
import { calculateMetrics } from '@main/utils/jsonl';
import type { Process } from '@main/types/chunks';
import type { ContentBlock, ParsedMessage, Project, Session } from '@main/types';
import { createLogger } from '@shared/utils/logger';

import { getAutoDetectedOpenCodeDataPath } from '../providers/OpenCodeProvider-cac';

const logger = createLogger('OpenCode:SessionStore');

type DbRow = Record<string, unknown>;

interface SQLiteDb {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): DbRow[];
    get(...params: unknown[]): DbRow | undefined;
  };
  close(): void;
}

interface OpenCodeSchema {
  session: boolean;
  message: boolean;
  part: boolean;
  todo: boolean;
}

interface OpenCodePart {
  id: string;
  messageID: string;
  sessionID: string;
  timeCreated: number;
  timeUpdated: number;
  data: Record<string, unknown>;
}

interface OpenCodeMessage {
  id: string;
  sessionID: string;
  timeCreated: number;
  timeUpdated: number;
  data: Record<string, unknown>;
  parts: OpenCodePart[];
}

interface OpenCodeSessionRow {
  id: string;
  projectID: string;
  workspaceID?: string;
  parentID?: string;
  slug?: string;
  directory: string;
  relativePath?: string;
  title: string;
  version?: string;
  agent?: string;
  model?: { id?: string; providerID?: string; variant?: string };
  summary?: {
    additions?: number;
    deletions?: number;
    files?: number;
    diffs?: unknown[];
  };
  cost: number;
  tokens: {
    input: number;
    output: number;
    reasoning: number;
    cache: { read: number; write: number };
  };
  time: {
    created: number;
    updated: number;
    compacting?: number;
    archived?: number;
  };
  permission?: unknown;
  revert?: unknown;
}

interface OpenCodeProjectBundle {
  project: Project;
  sessions: OpenCodeSessionRow[];
}

interface OpenCodeSessionListMetadata {
  messageCounts: Map<string, number>;
  todosBySession: Map<string, unknown[]>;
  childSessionIds: Set<string>;
}

export class OpenCodeSessionStoreCac {
  private dataPathOverride: string | null = null;

  setDataPathOverride(dataPath: string | null | undefined): void {
    this.dataPathOverride = dataPath ?? null;
  }

  getDataPath(): string {
    return this.dataPathOverride ?? getAutoDetectedOpenCodeDataPath();
  }

  getVirtualSessionPath(projectId: string, sessionId: string): string {
    return `opencode://${encodeURIComponent(projectId)}/${encodeURIComponent(sessionId)}`;
  }

  async listProjects(): Promise<Project[]> {
    const bundles = await this.loadProjectBundles();
    return bundles.map((bundle) => bundle.project);
  }

  async getProject(projectId: string): Promise<Project | null> {
    const bundles = await this.loadProjectBundles();
    return bundles.find((bundle) => bundle.project.id === projectId)?.project ?? null;
  }

  async listSessions(projectId: string): Promise<Session[]> {
    const bundle = await this.getProjectBundle(projectId);
    if (!bundle) return [];
    const metadata = await this.loadSessionListMetadata(bundle.sessions);
    const sessions = await Promise.all(
      bundle.sessions.map((row) => this.toSession(row, bundle.project, metadata))
    );
    return sessions.sort((a, b) => b.createdAt - a.createdAt);
  }

  async listSessionsPaginated(
    projectId: string,
    cursor: string | null,
    limit: number
  ): Promise<{
    sessions: Session[];
    nextCursor: string | null;
    hasMore: boolean;
    totalCount: number;
  }> {
    const sessions = await this.listSessions(projectId);
    let startIndex = 0;
    if (cursor) {
      try {
        const decoded = JSON.parse(Buffer.from(cursor, 'base64').toString('utf8')) as {
          index?: number;
        };
        startIndex = Math.max(0, decoded.index ?? 0);
      } catch {
        startIndex = 0;
      }
    }
    const page = sessions.slice(startIndex, startIndex + limit);
    const nextIndex = startIndex + page.length;
    const hasMore = nextIndex < sessions.length;
    return {
      sessions: page,
      nextCursor: hasMore
        ? Buffer.from(JSON.stringify({ index: nextIndex }), 'utf8').toString('base64')
        : null,
      hasMore,
      totalCount: sessions.length,
    };
  }

  async getSession(projectId: string, sessionId: string): Promise<Session | null> {
    const bundle = await this.getProjectBundle(projectId);
    if (!bundle) return null;
    const row = bundle.sessions.find((session) => session.id === sessionId);
    return row ? this.toSession(row, bundle.project) : null;
  }

  async getParsedMessages(projectId: string, sessionId: string): Promise<ParsedMessage[]> {
    const row = await this.getSessionRow(projectId, sessionId);
    if (!row) return [];
    const messages = await this.loadMessages(sessionId);
    return this.toParsedMessages(row, messages);
  }

  async listChildProcesses(projectId: string, sessionId: string): Promise<Process[]> {
    const bundle = await this.getProjectBundle(projectId);
    if (!bundle) return [];
    const children = bundle.sessions.filter((session) => session.parentID === sessionId);
    const parentMessages = await this.getParsedMessages(projectId, sessionId);
    const subtaskHints = this.extractSubtaskHints(parentMessages);

    const processes: Process[] = [];
    for (const child of children) {
      const messages = await this.getParsedMessages(projectId, child.id);
      const metrics = calculateMetrics(messages);
      const startTime = new Date(child.time.created);
      const endTime = new Date(child.time.updated);
      const hint = subtaskHints.shift();
      processes.push({
        id: child.id,
        filePath: this.getVirtualSessionPath(projectId, child.id),
        messages,
        startTime,
        endTime,
        durationMs: Math.max(0, endTime.getTime() - startTime.getTime()),
        metrics,
        description: hint?.description ?? child.title,
        subagentType: child.agent ?? hint?.agent,
        isParallel: false,
        parentTaskId: hint?.id,
        isOngoing: false,
      });
    }
    return processes;
  }

  async findSessionById(sessionId: string): Promise<{ projectId: string; session: Session } | null> {
    const bundles = await this.loadProjectBundles();
    for (const bundle of bundles) {
      const row = bundle.sessions.find((session) => session.id === sessionId);
      if (row) {
        return {
          projectId: bundle.project.id,
          session: await this.toSession(row, bundle.project),
        };
      }
    }
    return null;
  }

  async findSessionsByPartialId(fragment: string, maxResults = 50): Promise<
    Array<{ projectId: string; session: Session }>
  > {
    const lower = fragment.toLowerCase();
    const bundles = await this.loadProjectBundles();
    const matches: Array<{ projectId: string; session: Session }> = [];
    for (const bundle of bundles) {
      for (const row of bundle.sessions) {
        if (row.id.toLowerCase().includes(lower)) {
          matches.push({ projectId: bundle.project.id, session: await this.toSession(row, bundle.project) });
          if (matches.length >= maxResults) return matches;
        }
      }
    }
    return matches.sort((a, b) => b.session.createdAt - a.session.createdAt);
  }

  private async getProjectBundle(projectId: string): Promise<OpenCodeProjectBundle | null> {
    const bundles = await this.loadProjectBundles();
    return bundles.find((bundle) => bundle.project.id === projectId) ?? null;
  }

  private async getSessionRow(projectId: string, sessionId: string): Promise<OpenCodeSessionRow | null> {
    const bundle = await this.getProjectBundle(projectId);
    return bundle?.sessions.find((session) => session.id === sessionId) ?? null;
  }

  private async loadProjectBundles(): Promise<OpenCodeProjectBundle[]> {
    const sessions = await this.loadSessionRows();
    const groups = new Map<string, OpenCodeSessionRow[]>();
    for (const session of sessions) {
      const projectId = this.projectIdForDirectory(session.directory, session.projectID);
      const group = groups.get(projectId) ?? [];
      group.push(session);
      groups.set(projectId, group);
    }

    return [...groups.entries()].map(([projectId, group]) => {
      group.sort((a, b) => b.time.updated - a.time.updated);
      const projectPath = group[0]?.directory || projectId;
      const project: Project = {
        id: projectId,
        path: projectPath,
        name: path.basename(projectPath) || projectPath || projectId,
        sessions: group.map((session) => session.id),
        createdAt: Math.min(...group.map((session) => session.time.created)),
        mostRecentSession: Math.max(...group.map((session) => session.time.updated)),
      };
      return { project, sessions: group };
    });
  }

  private async loadSessionRows(): Promise<OpenCodeSessionRow[]> {
    const fromDb = await this.loadSessionRowsFromDb();
    if (fromDb.length > 0) return fromDb;
    return this.loadSessionRowsFromLegacyJson();
  }

  private async loadSessionRowsFromDb(): Promise<OpenCodeSessionRow[]> {
    const dbPath = await this.findDatabasePath();
    if (!dbPath) return [];
    let db: SQLiteDb | null = null;
    try {
      db = await openReadonlyDatabase(dbPath);
      const schema = readSchema(db);
      if (!schema.session) return [];
      const rows = db.prepare('SELECT * FROM session ORDER BY time_updated DESC, id DESC').all();
      return rows.map((row) => this.mapSessionRow(row));
    } catch (error) {
      logger.warn(`Failed to read OpenCode database at ${dbPath}`, error);
      return [];
    } finally {
      db?.close();
    }
  }

  private async loadMessages(sessionId: string): Promise<OpenCodeMessage[]> {
    const dbPath = await this.findDatabasePath();
    if (!dbPath) return this.loadLegacyMessages(sessionId);
    let db: SQLiteDb | null = null;
    try {
      db = await openReadonlyDatabase(dbPath);
      const schema = readSchema(db);
      if (!schema.message || !schema.part) return this.loadLegacyMessages(sessionId);

      const messageRows = db
        .prepare('SELECT * FROM message WHERE session_id = ? ORDER BY time_created ASC, id ASC')
        .all(sessionId);
      const partRows = db
        .prepare('SELECT * FROM part WHERE session_id = ? ORDER BY time_created ASC, id ASC')
        .all(sessionId);
      const partsByMessage = new Map<string, OpenCodePart[]>();
      for (const row of partRows) {
        const part = this.mapPartRow(row);
        const group = partsByMessage.get(part.messageID) ?? [];
        group.push(part);
        partsByMessage.set(part.messageID, group);
      }
      return messageRows.map((row) => {
        const message = this.mapMessageRow(row);
        message.parts = partsByMessage.get(message.id) ?? [];
        return message;
      });
    } catch (error) {
      logger.warn(`Failed to read OpenCode messages for ${sessionId}`, error);
      return this.loadLegacyMessages(sessionId);
    } finally {
      db?.close();
    }
  }

  private async loadTodos(sessionId: string): Promise<unknown[]> {
    const dbPath = await this.findDatabasePath();
    if (!dbPath) return [];
    let db: SQLiteDb | null = null;
    try {
      db = await openReadonlyDatabase(dbPath);
      const schema = readSchema(db);
      if (!schema.todo) return [];
      return db
        .prepare('SELECT * FROM todo WHERE session_id = ? ORDER BY position ASC')
        .all(sessionId)
        .map((row) => ({
          content: String(row.content ?? ''),
          status: String(row.status ?? ''),
          priority: String(row.priority ?? ''),
          position: toNumber(row.position),
          time: {
            created: toNumber(row.time_created),
            updated: toNumber(row.time_updated),
          },
        }));
    } catch {
      return [];
    } finally {
      db?.close();
    }
  }

  private async findDatabasePath(): Promise<string | null> {
    const dataPath = this.getDataPath();
    try {
      const entries = await fs.promises.readdir(dataPath, { withFileTypes: true });
      const candidates = entries
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
        .filter((name) => /^opencode(?:-[A-Za-z0-9._-]+)?\.db$/.test(name))
        .sort((a, b) => (a === 'opencode.db' ? -1 : b === 'opencode.db' ? 1 : a.localeCompare(b)));
      for (const candidate of candidates) {
        const fullPath = path.join(dataPath, candidate);
        try {
          await fs.promises.access(fullPath, fs.constants.R_OK);
          return fullPath;
        } catch {
          // Try next candidate.
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  private mapSessionRow(row: DbRow): OpenCodeSessionRow {
    const projectID = String(row.project_id ?? row.projectID ?? 'opencode');
    const directory = String(row.directory ?? row.path ?? '');
    const model = parseJsonObject(row.model);
    return {
      id: String(row.id),
      projectID,
      workspaceID: optionalString(row.workspace_id),
      parentID: optionalString(row.parent_id),
      slug: optionalString(row.slug),
      directory,
      relativePath: optionalString(row.path),
      title: String(row.title ?? row.slug ?? row.id),
      version: optionalString(row.version),
      agent: optionalString(row.agent),
      model: model
        ? {
            id: optionalString(model.id),
            providerID: optionalString(model.providerID),
            variant: optionalString(model.variant),
          }
        : undefined,
      summary:
        row.summary_additions !== undefined ||
        row.summary_deletions !== undefined ||
        row.summary_files !== undefined
          ? {
              additions: toNumber(row.summary_additions),
              deletions: toNumber(row.summary_deletions),
              files: toNumber(row.summary_files),
              diffs: parseJsonArray(row.summary_diffs),
            }
          : undefined,
      cost: toNumber(row.cost),
      tokens: {
        input: toNumber(row.tokens_input),
        output: toNumber(row.tokens_output),
        reasoning: toNumber(row.tokens_reasoning),
        cache: {
          read: toNumber(row.tokens_cache_read),
          write: toNumber(row.tokens_cache_write),
        },
      },
      permission: parseJsonValue(row.permission),
      revert: parseJsonValue(row.revert),
      time: {
        created: toNumber(row.time_created),
        updated: toNumber(row.time_updated),
        compacting: optionalNumber(row.time_compacting),
        archived: optionalNumber(row.time_archived),
      },
    };
  }

  private mapMessageRow(row: DbRow): OpenCodeMessage {
    return {
      id: String(row.id),
      sessionID: String(row.session_id),
      timeCreated: toNumber(row.time_created),
      timeUpdated: toNumber(row.time_updated),
      data: parseJsonObject(row.data) ?? {},
      parts: [],
    };
  }

  private mapPartRow(row: DbRow): OpenCodePart {
    return {
      id: String(row.id),
      messageID: String(row.message_id),
      sessionID: String(row.session_id),
      timeCreated: toNumber(row.time_created),
      timeUpdated: toNumber(row.time_updated),
      data: parseJsonObject(row.data) ?? {},
    };
  }

  private async loadSessionListMetadata(
    sessions: OpenCodeSessionRow[]
  ): Promise<OpenCodeSessionListMetadata> {
    const childSessionIds = new Set(
      sessions.map((session) => session.parentID).filter((id): id is string => Boolean(id))
    );
    const emptyMetadata: OpenCodeSessionListMetadata = {
      messageCounts: new Map(),
      todosBySession: new Map(),
      childSessionIds,
    };
    const dbPath = await this.findDatabasePath();
    if (!dbPath) {
      const legacyCounts = await Promise.all(
        sessions.map(async (session) => [session.id, (await this.loadLegacyMessages(session.id)).length] as const)
      );
      return {
        ...emptyMetadata,
        messageCounts: new Map(legacyCounts),
      };
    }

    let db: SQLiteDb | null = null;
    try {
      db = await openReadonlyDatabase(dbPath);
      const schema = readSchema(db);
      const messageCounts = new Map<string, number>();
      const todosBySession = new Map<string, unknown[]>();

      if (schema.message) {
        const rows = db
          .prepare('SELECT session_id, COUNT(*) AS count FROM message GROUP BY session_id')
          .all();
        for (const row of rows) {
          messageCounts.set(String(row.session_id), toNumber(row.count));
        }
      }

      if (schema.todo) {
        const rows = db.prepare('SELECT * FROM todo ORDER BY session_id ASC, position ASC').all();
        for (const row of rows) {
          const sessionId = String(row.session_id ?? '');
          if (!sessionId) continue;
          const todos = todosBySession.get(sessionId) ?? [];
          todos.push({
            content: String(row.content ?? ''),
            status: String(row.status ?? ''),
            priority: String(row.priority ?? ''),
            position: toNumber(row.position),
            time: {
              created: toNumber(row.time_created),
              updated: toNumber(row.time_updated),
            },
          });
          todosBySession.set(sessionId, todos);
        }
      }

      return {
        messageCounts,
        todosBySession,
        childSessionIds,
      };
    } catch (error) {
      logger.warn('Failed to read OpenCode session list metadata in batch', error);
      return emptyMetadata;
    } finally {
      db?.close();
    }
  }

  private async toSession(
    row: OpenCodeSessionRow,
    project: Project,
    metadata?: OpenCodeSessionListMetadata
  ): Promise<Session> {
    const [messageCount, todos, hasSubagents] = metadata
      ? [
          metadata.messageCounts.get(row.id) ?? 0,
          metadata.todosBySession.get(row.id) ?? [],
          metadata.childSessionIds.has(row.id),
        ]
      : await Promise.all([
          this.countMessages(row.id),
          this.loadTodos(row.id),
          this.hasChildSessions(row.id),
        ]);
    return {
      id: row.id,
      projectId: project.id,
      projectPath: project.path,
      todoData: todos.length > 0 ? todos : undefined,
      createdAt: row.time.created,
      updatedAt: row.time.updated,
      firstMessage: row.title,
      messageTimestamp: new Date(row.time.created).toISOString(),
      hasSubagents,
      messageCount,
      isOngoing: false,
      metadataLevel: 'deep',
      contextConsumption: totalTokens(row.tokens),
      compactionCount: 0,
    };
  }

  private async countMessages(sessionId: string): Promise<number> {
    const dbPath = await this.findDatabasePath();
    if (!dbPath) return (await this.loadLegacyMessages(sessionId)).length;
    let db: SQLiteDb | null = null;
    try {
      db = await openReadonlyDatabase(dbPath);
      const schema = readSchema(db);
      if (!schema.message) return 0;
      const row = db.prepare('SELECT COUNT(*) AS count FROM message WHERE session_id = ?').get(sessionId);
      return toNumber(row?.count);
    } catch {
      return 0;
    } finally {
      db?.close();
    }
  }

  private async hasChildSessions(sessionId: string): Promise<boolean> {
    const sessions = await this.loadSessionRows();
    return sessions.some((session) => session.parentID === sessionId);
  }

  private toParsedMessages(
    session: OpenCodeSessionRow,
    messages: OpenCodeMessage[]
  ): ParsedMessage[] {
    return messages.map((message) => {
      const role = String(message.data.role ?? 'assistant');
      const content = this.partsToContent(message.parts, role);
      const modelID = optionalString(message.data.modelID) ?? session.model?.id;
      const providerID = optionalString(message.data.providerID) ?? session.model?.providerID;
      const usage = extractUsage(message.data, message.parts);
      const timestamp = new Date(
        toNumber((message.data.time as { created?: unknown } | undefined)?.created) || message.timeCreated
      );
      return {
        uuid: message.id,
        parentUuid: optionalString(message.data.parentID) ?? null,
        type: role === 'user' ? 'user' : 'assistant',
        timestamp,
        role,
        content,
        usage,
        model: providerID && modelID ? `${providerID}/${modelID}` : modelID,
        cwd: session.directory,
        agentId: optionalString(message.data.agent) ?? session.agent,
        isSidechain: false,
        isMeta: false,
        userType: role === 'user' ? 'external' : undefined,
        isCompactSummary: message.parts.some((part) => part.data.type === 'compaction'),
        toolCalls: extractOpenCodeToolCalls(message.parts),
        toolResults: [],
        requestId: optionalString(message.data.requestID),
      } satisfies ParsedMessage;
    });
  }

  private partsToContent(parts: OpenCodePart[], role: string): string | ContentBlock[] {
    if (role === 'user') {
      const text = parts
        .map((part) => partToText(part.data))
        .filter(Boolean)
        .join('\n\n');
      return text || '';
    }

    const blocks: ContentBlock[] = [];
    for (const part of parts) {
      const data = part.data;
      const type = data.type;
      if (type === 'text') {
        blocks.push({ type: 'text', text: String(data.text ?? '') });
      } else if (type === 'reasoning') {
        blocks.push({ type: 'thinking', thinking: String(data.text ?? ''), signature: '' });
      } else if (type === 'tool') {
        const state = parseJsonObject(data.state) ?? (isRecord(data.state) ? data.state : {});
        blocks.push({
          type: 'tool_use',
          id: String(data.callID ?? part.id),
          name: String(data.tool ?? 'tool'),
          input: isRecord(state.input) ? state.input : {},
        });
      } else if (type === 'subtask') {
        blocks.push({
          type: 'tool_use',
          id: part.id,
          name: 'Task',
          input: {
            description: String(data.description ?? ''),
            prompt: String(data.prompt ?? ''),
            subagent_type: String(data.agent ?? ''),
          },
        });
      } else if (type === 'agent') {
        blocks.push({ type: 'text', text: `Agent: ${String(data.name ?? '')}` });
      } else if (type === 'compaction') {
        blocks.push({ type: 'text', text: 'OpenCode compacted the session context.' });
      }
    }
    return blocks;
  }

  private extractSubtaskHints(messages: ParsedMessage[]): Array<{
    id: string;
    description?: string;
    agent?: string;
  }> {
    return messages.flatMap((message) =>
      message.toolCalls
        .filter((call) => call.name === 'Task')
        .map((call) => ({
          id: call.id,
          description: call.taskDescription,
          agent: call.taskSubagentType,
        }))
    );
  }

  private projectIdForDirectory(directory: string, fallback: string): string {
    const source = directory || `opencode-${fallback}`;
    return encodePath(source);
  }

  private async loadSessionRowsFromLegacyJson(): Promise<OpenCodeSessionRow[]> {
    const storagePath = path.join(this.getDataPath(), 'storage');
    const rows: OpenCodeSessionRow[] = [];
    for (const filePath of await listJsonFiles(path.join(storagePath, 'session'))) {
      try {
        const raw = JSON.parse(await fs.promises.readFile(filePath, 'utf8')) as Record<string, unknown>;
        if (!raw.id) continue;
        rows.push(
          this.mapSessionRow({
            id: raw.id,
            project_id: raw.projectID ?? raw.project_id ?? 'legacy',
            workspace_id: raw.workspaceID,
            parent_id: raw.parentID,
            slug: raw.slug,
            directory: raw.directory,
            path: raw.path,
            title: raw.title,
            version: raw.version,
            agent: raw.agent,
            model: raw.model,
            summary_additions: (raw.summary as Record<string, unknown> | undefined)?.additions,
            summary_deletions: (raw.summary as Record<string, unknown> | undefined)?.deletions,
            summary_files: (raw.summary as Record<string, unknown> | undefined)?.files,
            summary_diffs: (raw.summary as Record<string, unknown> | undefined)?.diffs,
            cost: raw.cost,
            tokens_input: (raw.tokens as Record<string, unknown> | undefined)?.input,
            tokens_output: (raw.tokens as Record<string, unknown> | undefined)?.output,
            tokens_reasoning: (raw.tokens as Record<string, unknown> | undefined)?.reasoning,
            tokens_cache_read: ((raw.tokens as Record<string, unknown> | undefined)?.cache as Record<
              string,
              unknown
            > | undefined)?.read,
            tokens_cache_write: ((raw.tokens as Record<string, unknown> | undefined)?.cache as Record<
              string,
              unknown
            > | undefined)?.write,
            time_created: (raw.time as Record<string, unknown> | undefined)?.created,
            time_updated: (raw.time as Record<string, unknown> | undefined)?.updated,
            time_archived: (raw.time as Record<string, unknown> | undefined)?.archived,
          })
        );
      } catch {
        // Ignore malformed legacy files.
      }
    }
    return rows;
  }

  private async loadLegacyMessages(sessionId: string): Promise<OpenCodeMessage[]> {
    const storagePath = path.join(this.getDataPath(), 'storage');
    const messageFiles = await listJsonFiles(path.join(storagePath, 'message', sessionId));
    const messages: OpenCodeMessage[] = [];
    for (const filePath of messageFiles) {
      try {
        const raw = JSON.parse(await fs.promises.readFile(filePath, 'utf8')) as Record<string, unknown>;
        const message = this.mapMessageRow({
          id: raw.id,
          session_id: raw.sessionID ?? sessionId,
          time_created: (raw.time as Record<string, unknown> | undefined)?.created,
          time_updated:
            (raw.time as Record<string, unknown> | undefined)?.updated ??
            (raw.time as Record<string, unknown> | undefined)?.completed,
          data: raw,
        });
        const partFiles = await listJsonFiles(path.join(storagePath, 'part', message.id));
        message.parts = (
          await Promise.all(
            partFiles.map(async (partPath) => {
              const partRaw = JSON.parse(await fs.promises.readFile(partPath, 'utf8')) as Record<
                string,
                unknown
              >;
              return this.mapPartRow({
                id: partRaw.id,
                session_id: partRaw.sessionID ?? sessionId,
                message_id: partRaw.messageID ?? message.id,
                time_created: (partRaw.time as Record<string, unknown> | undefined)?.created,
                time_updated: (partRaw.time as Record<string, unknown> | undefined)?.updated,
                data: partRaw,
              });
            })
          )
        ).sort((a, b) => a.timeCreated - b.timeCreated);
        messages.push(message);
      } catch {
        // Ignore malformed legacy message files.
      }
    }
    return messages.sort((a, b) => a.timeCreated - b.timeCreated);
  }
}

async function openReadonlyDatabase(dbPath: string): Promise<SQLiteDb> {
  const sqlite = (await import('node:sqlite')) as unknown as {
    DatabaseSync: new (location: string, options?: Record<string, unknown>) => SQLiteDb;
  };
  const db = new sqlite.DatabaseSync(dbPath, { readOnly: true, timeout: 5000 });
  db.exec('PRAGMA query_only = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  return db;
}

function readSchema(db: SQLiteDb): OpenCodeSchema {
  const rows = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('session','message','part','todo')")
    .all();
  const names = new Set(rows.map((row) => String(row.name)));
  return {
    session: names.has('session'),
    message: names.has('message'),
    part: names.has('part'),
    todo: names.has('todo'),
  };
}

function parseJsonValue(value: unknown): unknown {
  if (typeof value !== 'string') return value ?? undefined;
  if (!value.trim()) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function parseJsonObject(value: unknown): Record<string, unknown> | undefined {
  const parsed = parseJsonValue(value);
  return isRecord(parsed) ? parsed : undefined;
}

function parseJsonArray(value: unknown): unknown[] | undefined {
  const parsed = parseJsonValue(value);
  return Array.isArray(parsed) ? parsed : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  const number = toNumber(value);
  return number === 0 && (value === null || value === undefined || value === '') ? undefined : number;
}

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function totalTokens(tokens: OpenCodeSessionRow['tokens']): number {
  return tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write;
}

function partToText(data: Record<string, unknown>): string {
  if (data.type === 'text') return String(data.text ?? '');
  if (data.type === 'file') return `[file: ${String(data.filename ?? data.url ?? '')}]`;
  if (data.type === 'subtask') return String(data.prompt ?? data.description ?? '');
  return '';
}

function extractUsage(message: Record<string, unknown>, parts: OpenCodePart[]) {
  const messageTokens = parseJsonObject(message.tokens);
  const finishPart = parts.find((part) => part.data.type === 'step-finish');
  const partTokens = finishPart ? parseJsonObject(finishPart.data.tokens) : undefined;
  const tokens = messageTokens ?? partTokens;
  if (!tokens) return undefined;
  const cache = isRecord(tokens.cache) ? tokens.cache : {};
  return {
    input_tokens: toNumber(tokens.input),
    output_tokens: toNumber(tokens.output) + toNumber(tokens.reasoning),
    cache_read_input_tokens: toNumber(cache.read),
    cache_creation_input_tokens: toNumber(cache.write),
  };
}

function extractOpenCodeToolCalls(parts: OpenCodePart[]) {
  return parts
    .filter((part) => part.data.type === 'tool' || part.data.type === 'subtask')
    .map((part) => {
      if (part.data.type === 'subtask') {
        return {
          id: part.id,
          name: 'Task',
          input: {
            description: String(part.data.description ?? ''),
            prompt: String(part.data.prompt ?? ''),
            subagent_type: String(part.data.agent ?? ''),
          },
          isTask: true,
          taskDescription: String(part.data.description ?? part.data.prompt ?? ''),
          taskSubagentType: String(part.data.agent ?? ''),
        };
      }
      const state = parseJsonObject(part.data.state) ?? (isRecord(part.data.state) ? part.data.state : {});
      return {
        id: String(part.data.callID ?? part.id),
        name: String(part.data.tool ?? 'tool'),
        input: isRecord(state.input) ? state.input : {},
        isTask: false,
      };
    });
}

async function listJsonFiles(dir: string): Promise<string[]> {
  const result: string[] = [];
  async function visit(current: string): Promise<void> {
    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await visit(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        result.push(fullPath);
      }
    }
  }
  await visit(dir);
  return result;
}

export const openCodeSessionStoreCac = new OpenCodeSessionStoreCac();
