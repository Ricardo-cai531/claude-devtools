import type { CliType } from './cliProvider';

export type SessionStatsRangePreset = 'today' | 'last-7-days' | 'last-30-days' | 'custom' | 'all';

export type SessionStatsBucketGranularity = 'hour' | 'day';

export interface SessionStatsTimeRange {
  preset: SessionStatsRangePreset;
  start?: string;
  end?: string;
}

export interface NormalizedSessionStatsTimeRange {
  preset: SessionStatsRangePreset;
  start: string | null;
  end: string | null;
  granularity: SessionStatsBucketGranularity;
}

export interface SessionStatsFilters {
  cliType: CliType;
  timeRange: SessionStatsTimeRange;
  projectIds?: string[];
  models?: string[];
  tools?: string[];
}

export interface NormalizedSessionStatsFilters {
  cliType: CliType;
  timeRange: NormalizedSessionStatsTimeRange;
  projectIds: string[];
  models: string[];
  tools: string[];
}

export interface SessionStatsTotals {
  sessions: number;
  messages: number;
  userMessages: number;
  assistantMessages: number;
  toolCalls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  subagents: number;
  ongoingSessions: number;
  unknownTokenSessions: number;
  erroredSessions: number;
  lastActivityAt: string | null;
}

export interface SessionStatsBucket {
  key: string;
  label: string;
  start: string;
  end: string;
  sessions: number;
  messages: number;
  toolCalls: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface SessionStatsProjectBreakdown {
  projectId: string;
  projectPath: string;
  projectName: string;
  sessions: number;
  messages: number;
  toolCalls: number;
  totalTokens: number;
  estimatedCostUsd: number;
  ongoingSessions: number;
  lastActivityAt: string | null;
}

export interface SessionStatsModelBreakdown {
  model: string;
  sessions: number;
  messages: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface SessionStatsToolBreakdown {
  toolName: string;
  calls: number;
  sessions: number;
  erroredResults: number;
}

export interface SessionStatsMetadata {
  cliType: CliType;
  generatedAt: string;
  cacheHit: boolean;
  scannedProjects: number;
  scannedSessions: number;
  skippedSessions: number;
  warnings: string[];
}

export interface SessionStatsResponse {
  filters: NormalizedSessionStatsFilters;
  totals: SessionStatsTotals;
  buckets: SessionStatsBucket[];
  projects: SessionStatsProjectBreakdown[];
  models: SessionStatsModelBreakdown[];
  tools: SessionStatsToolBreakdown[];
  metadata: SessionStatsMetadata;
}

export interface SessionStatsErrorResponse {
  message: string;
  code: 'invalid-filter' | 'scan-failed' | 'unknown';
}
