import type { SessionStatsFilters, SessionStatsRangePreset } from '@shared/types';
import { createLogger } from '@shared/utils/logger';

import { extractCliType } from './cliTypeHelpers-cac';

import type { HttpServices } from './index';
import type { FastifyInstance } from 'fastify';

const logger = createLogger('HTTP:stats');

interface StatsQuerystring {
  cliType?: string;
  range?: SessionStatsRangePreset;
  preset?: SessionStatsRangePreset;
  start?: string;
  end?: string;
  projectId?: string;
  projectIds?: string;
  model?: string;
  models?: string;
  tool?: string;
  tools?: string;
}

function splitList(value: string | undefined): string[] | undefined {
  if (!value) {
    return undefined;
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildFilters(query: StatsQuerystring, cliType: ReturnType<typeof extractCliType>): SessionStatsFilters {
  return {
    cliType,
    timeRange: {
      preset: query.preset ?? query.range ?? 'last-7-days',
      start: query.start,
      end: query.end,
    },
    projectIds: splitList(query.projectIds) ?? (query.projectId ? [query.projectId] : undefined),
    models: splitList(query.models) ?? (query.model ? [query.model] : undefined),
    tools: splitList(query.tools) ?? (query.tool ? [query.tool] : undefined),
  };
}

export function registerStatsRoutes(app: FastifyInstance, services: HttpServices): void {
  app.get<{ Querystring: StatsQuerystring }>('/api/stats/session-summary', async (request) => {
    try {
      const cliType = extractCliType(request);
      return await services.sessionStatsService.getStats(buildFilters(request.query, cliType));
    } catch (error) {
      logger.error('Error in GET /api/stats/session-summary:', error);
      return {
        error: 'Failed to load session statistics',
        message: error instanceof Error ? error.message : String(error),
      };
    }
  });
}
