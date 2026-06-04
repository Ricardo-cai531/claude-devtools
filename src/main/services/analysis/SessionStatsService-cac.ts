import type { ParsedMessage, Project, Session, SessionMetrics, ToolCall } from '@main/types';
import type {
  CliType,
  NormalizedSessionStatsFilters,
  SessionStatsBucket,
  SessionStatsFilters,
  SessionStatsModelBreakdown,
  SessionStatsProjectBreakdown,
  SessionStatsResponse,
  SessionStatsToolBreakdown,
  SessionStatsTotals,
} from '@shared/types';
import {
  isTimestampInSessionStatsRange,
  normalizeSessionStatsFilters,
} from '@shared/utils/sessionStatsFilters-cac';
import { createLogger } from '@shared/utils/logger';

import type { ProjectScanner } from '../discovery/ProjectScanner';
import type { SessionParser } from '../parsing/SessionParser';

const logger = createLogger('Analysis:SessionStatsService');

interface CachedStats {
  freshness: string;
  response: SessionStatsResponse;
}

interface SessionStatsServiceDeps {
  projectScanner: ProjectScanner;
  sessionParser: SessionParser;
}

interface SessionInput {
  project: Project;
  session: Session;
  freshness: string;
}

interface MutableBreakdown {
  sessions: Set<string>;
  messages: number;
  toolCalls: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

function createTotals(): SessionStatsTotals {
  return {
    sessions: 0,
    messages: 0,
    userMessages: 0,
    assistantMessages: 0,
    toolCalls: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    subagents: 0,
    ongoingSessions: 0,
    unknownTokenSessions: 0,
    erroredSessions: 0,
    lastActivityAt: null,
  };
}

function safeNumber(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function addMetrics(totals: SessionStatsTotals, metrics: SessionMetrics): void {
  totals.inputTokens += safeNumber(metrics.inputTokens);
  totals.outputTokens += safeNumber(metrics.outputTokens);
  totals.cacheReadTokens += safeNumber(metrics.cacheReadTokens);
  totals.cacheCreationTokens += safeNumber(metrics.cacheCreationTokens);
  totals.totalTokens += safeNumber(metrics.totalTokens);
  totals.estimatedCostUsd += safeNumber(metrics.costUsd ?? 0);
}

function setLatestActivity(totals: SessionStatsTotals, timestamp: Date): void {
  const iso = timestamp.toISOString();
  if (!totals.lastActivityAt || iso > totals.lastActivityAt) {
    totals.lastActivityAt = iso;
  }
}

function getMessageTimestamp(session: Session, messages: ParsedMessage[]): Date {
  if (session.updatedAt) {
    return new Date(session.updatedAt);
  }
  if (session.messageTimestamp) {
    return new Date(session.messageTimestamp);
  }
  const lastMessage = messages[messages.length - 1];
  return lastMessage?.timestamp ?? new Date(session.createdAt);
}

function buildBucketBounds(timestamp: Date, granularity: 'hour' | 'day'): { start: Date; end: Date } {
  if (granularity === 'hour') {
    const start = new Date(
      timestamp.getFullYear(),
      timestamp.getMonth(),
      timestamp.getDate(),
      timestamp.getHours()
    );
    const end = new Date(start);
    end.setHours(start.getHours() + 1);
    end.setMilliseconds(end.getMilliseconds() - 1);
    return { start, end };
  }

  const start = new Date(timestamp.getFullYear(), timestamp.getMonth(), timestamp.getDate());
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  end.setMilliseconds(end.getMilliseconds() - 1);
  return { start, end };
}

function formatBucketLabel(timestamp: Date, granularity: 'hour' | 'day'): string {
  if (granularity === 'hour') {
    return `${timestamp.getFullYear()}-${String(timestamp.getMonth() + 1).padStart(2, '0')}-${String(
      timestamp.getDate()
    ).padStart(2, '0')} ${String(timestamp.getHours()).padStart(2, '0')}:00`;
  }
  return `${timestamp.getFullYear()}-${String(timestamp.getMonth() + 1).padStart(2, '0')}-${String(
    timestamp.getDate()
  ).padStart(2, '0')}`;
}

function addToolCalls(map: Map<string, SessionStatsToolBreakdown>, calls: ToolCall[], sessionId: string): void {
  const sessionToolNames = new Set<string>();
  for (const call of calls) {
    const current =
      map.get(call.name) ??
      ({
        toolName: call.name,
        calls: 0,
        sessions: 0,
        erroredResults: 0,
      } satisfies SessionStatsToolBreakdown);
    current.calls += 1;
    map.set(call.name, current);
    sessionToolNames.add(call.name);
  }

  for (const name of sessionToolNames) {
    const current = map.get(name);
    if (current) {
      current.sessions += 1;
      map.set(name, current);
    }
  }
}

export class SessionStatsService {
  private readonly projectScanner: ProjectScanner;
  private readonly sessionParser: SessionParser;
  private readonly cache = new Map<string, CachedStats>();

  constructor(deps: SessionStatsServiceDeps) {
    this.projectScanner = deps.projectScanner;
    this.sessionParser = deps.sessionParser;
  }

  clearCache(cliType?: CliType): void {
    if (!cliType) {
      this.cache.clear();
      return;
    }

    for (const key of this.cache.keys()) {
      if (key.startsWith(`${cliType}:`)) {
        this.cache.delete(key);
      }
    }
  }

  async getStats(filters: Partial<SessionStatsFilters>): Promise<SessionStatsResponse> {
    const normalized = normalizeSessionStatsFilters(filters);
    const inputs = await this.collectSessionInputs(normalized);
    const freshness = inputs.map((input) => input.freshness).sort().join('|');
    const cacheKey = this.buildCacheKey(normalized);
    const cached = this.cache.get(cacheKey);
    if (cached?.freshness === freshness) {
      return {
        ...cached.response,
        metadata: {
          ...cached.response.metadata,
          cacheHit: true,
          generatedAt: new Date().toISOString(),
        },
      };
    }

    const response = await this.aggregate(normalized, inputs, freshness);
    this.cache.set(cacheKey, { freshness, response });
    return response;
  }

  private buildCacheKey(filters: NormalizedSessionStatsFilters): string {
    return `${filters.cliType}:${JSON.stringify(filters)}`;
  }

  private async collectSessionInputs(filters: NormalizedSessionStatsFilters): Promise<SessionInput[]> {
    const projects = await this.projectScanner.scan(filters.cliType);
    const selectedProjectIds = new Set(filters.projectIds);
    const projectInputs = selectedProjectIds.size
      ? projects.filter((project) => selectedProjectIds.has(project.id))
      : projects;

    const inputs: SessionInput[] = [];
    for (const project of projectInputs) {
      const sessions = await this.projectScanner.listSessions(project.id, filters.cliType);
      for (const session of sessions) {
        const activity = session.updatedAt ?? session.createdAt;
        if (
          activity &&
          !isTimestampInSessionStatsRange(new Date(activity), filters.timeRange)
        ) {
          continue;
        }
        const filePath = this.projectScanner.getSessionPath(project.id, session.id, filters.cliType);
        let freshness = `${filters.cliType}:${project.id}:${session.id}:unknown`;
        try {
          const stat = await this.projectScanner.getFileSystemProvider().stat(filePath);
          freshness = `${filters.cliType}:${project.id}:${session.id}:${stat.mtimeMs}:${stat.size}`;
        } catch {
          freshness = `${filters.cliType}:${project.id}:${session.id}:missing`;
        }
        inputs.push({ project, session, freshness });
      }
    }

    return inputs;
  }

  private async aggregate(
    filters: NormalizedSessionStatsFilters,
    inputs: SessionInput[],
    _freshness: string
  ): Promise<SessionStatsResponse> {
    const totals = createTotals();
    const warnings: string[] = [];
    const projectMap = new Map<string, SessionStatsProjectBreakdown>();
    const modelMap = new Map<string, MutableBreakdown>();
    const toolMap = new Map<string, SessionStatsToolBreakdown>();
    const bucketMap = new Map<string, SessionStatsBucket>();
    let skippedSessions = 0;

    for (const input of inputs) {
      try {
        const parsed = await this.sessionParser.parseSession(
          input.project.id,
          input.session.id,
          filters.cliType
        );
        const timestamp = getMessageTimestamp(input.session, parsed.messages);
        if (!isTimestampInSessionStatsRange(timestamp, filters.timeRange)) {
          skippedSessions += 1;
          continue;
        }

        const models = new Set(parsed.messages.map((msg) => msg.model).filter(Boolean) as string[]);
        if (filters.models.length && !filters.models.some((model) => models.has(model))) {
          skippedSessions += 1;
          continue;
        }

        const toolNames = new Set(parsed.messages.flatMap((msg) => msg.toolCalls.map((call) => call.name)));
        if (filters.tools.length && !filters.tools.some((tool) => toolNames.has(tool))) {
          skippedSessions += 1;
          continue;
        }

        totals.sessions += 1;
        totals.messages += parsed.metrics.messageCount;
        totals.userMessages += parsed.byType.realUser.length;
        totals.assistantMessages += parsed.byType.assistant.length;
        const sessionToolCalls = parsed.messages.reduce((sum, msg) => sum + msg.toolCalls.length, 0);
        totals.toolCalls += sessionToolCalls;
        totals.subagents += parsed.taskCalls.length;
        totals.ongoingSessions += input.session.isOngoing ? 1 : 0;
        if (!parsed.metrics.totalTokens) {
          totals.unknownTokenSessions += 1;
        }
        addMetrics(totals, parsed.metrics);
        setLatestActivity(totals, timestamp);

        this.addProjectBreakdown(
          projectMap,
          input,
          parsed.metrics,
          timestamp,
          parsed.messages.length,
          sessionToolCalls
        );
        this.addModelBreakdown(modelMap, models, input.session.id, parsed.metrics, parsed.messages.length);
        addToolCalls(toolMap, parsed.messages.flatMap((msg) => msg.toolCalls), input.session.id);
        this.addBucket(
          bucketMap,
          filters,
          timestamp,
          parsed.metrics,
          parsed.messages.length,
          sessionToolCalls
        );
      } catch (error) {
        totals.erroredSessions += 1;
        warnings.push(`Failed to parse session ${input.session.id}: ${(error as Error).message}`);
        logger.warn(`Failed to aggregate session ${input.session.id}`, error);
      }
    }

    return {
      filters,
      totals,
      buckets: [...bucketMap.values()].sort((a, b) => a.start.localeCompare(b.start)),
      projects: [...projectMap.values()].sort((a, b) => b.totalTokens - a.totalTokens),
      models: [...modelMap.entries()]
        .map(([model, value]) => ({
          model,
          sessions: value.sessions.size,
          messages: value.messages,
          totalTokens: value.totalTokens,
          estimatedCostUsd: value.estimatedCostUsd,
        }))
        .sort((a, b) => b.totalTokens - a.totalTokens),
      tools: [...toolMap.values()].sort((a, b) => b.calls - a.calls),
      metadata: {
        cliType: filters.cliType,
        generatedAt: new Date().toISOString(),
        cacheHit: false,
        scannedProjects: new Set(inputs.map((input) => input.project.id)).size,
        scannedSessions: inputs.length,
        skippedSessions,
        warnings,
      },
    };
  }

  private addProjectBreakdown(
    map: Map<string, SessionStatsProjectBreakdown>,
    input: SessionInput,
    metrics: SessionMetrics,
    timestamp: Date,
    messageCount: number,
    toolCalls: number
  ): void {
    const current =
      map.get(input.project.id) ??
      ({
        projectId: input.project.id,
        projectPath: input.project.path,
        projectName: input.project.name,
        sessions: 0,
        messages: 0,
        toolCalls: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
        ongoingSessions: 0,
        lastActivityAt: null,
      } satisfies SessionStatsProjectBreakdown);

    current.sessions += 1;
    current.messages += messageCount;
    current.toolCalls += toolCalls;
    current.totalTokens += safeNumber(metrics.totalTokens);
    current.estimatedCostUsd += safeNumber(metrics.costUsd ?? 0);
    current.ongoingSessions += input.session.isOngoing ? 1 : 0;
    const iso = timestamp.toISOString();
    if (!current.lastActivityAt || iso > current.lastActivityAt) {
      current.lastActivityAt = iso;
    }
    map.set(input.project.id, current);
  }

  private addModelBreakdown(
    map: Map<string, MutableBreakdown>,
    models: Set<string>,
    sessionId: string,
    metrics: SessionMetrics,
    messageCount: number
  ): void {
    const names = models.size ? [...models] : ['unknown'];
    for (const model of names) {
      const current =
        map.get(model) ??
        ({
          sessions: new Set<string>(),
          messages: 0,
          toolCalls: 0,
          totalTokens: 0,
          estimatedCostUsd: 0,
        } satisfies MutableBreakdown);
      current.sessions.add(sessionId);
      current.messages += messageCount;
      current.totalTokens += safeNumber(metrics.totalTokens);
      current.estimatedCostUsd += safeNumber(metrics.costUsd ?? 0);
      map.set(model, current);
    }
  }

  private addBucket(
    map: Map<string, SessionStatsBucket>,
    filters: NormalizedSessionStatsFilters,
    timestamp: Date,
    metrics: SessionMetrics,
    messageCount: number,
    toolCalls: number
  ): void {
    const { start, end } = buildBucketBounds(timestamp, filters.timeRange.granularity);
    const key = start.toISOString();
    const current =
      map.get(key) ??
      ({
        key,
        label: formatBucketLabel(start, filters.timeRange.granularity),
        start: start.toISOString(),
        end: end.toISOString(),
        sessions: 0,
        messages: 0,
        toolCalls: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
      } satisfies SessionStatsBucket);

    current.sessions += 1;
    current.messages += messageCount;
    current.toolCalls += toolCalls;
    current.totalTokens += safeNumber(metrics.totalTokens);
    current.estimatedCostUsd += safeNumber(metrics.costUsd ?? 0);
    map.set(key, current);
  }
}
