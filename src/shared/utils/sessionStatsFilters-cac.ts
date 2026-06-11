import {
  DEFAULT_CLI_TYPE,
  type CliType,
  type NormalizedSessionStatsFilters,
  type NormalizedSessionStatsTimeRange,
  type SessionStatsBucketGranularity,
  type SessionStatsFilters,
  type SessionStatsRangePreset,
  type SessionStatsTimeRange,
} from '@shared/types';

const VALID_PRESETS = new Set<SessionStatsRangePreset>([
  'today',
  'last-7-days',
  'last-30-days',
  'custom',
  'all',
]);

const VALID_CLI_TYPES = new Set<CliType>(['claude-code', 'codeagent', 'opencode']);

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

function parseLocalDateBoundary(value: string, boundary: 'start' | 'end'): Date {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error('Date value cannot be empty');
  }

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const date =
      boundary === 'start'
        ? new Date(year, month - 1, day)
        : new Date(year, month - 1, day, 23, 59, 59, 999);
    if (Number.isNaN(date.getTime()) || date.getMonth() !== month - 1) {
      throw new Error(`Invalid date: ${value}`);
    }
    return date;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: ${value}`);
  }
  return parsed;
}

function chooseGranularity(start: Date | null, end: Date | null): SessionStatsBucketGranularity {
  if (!start || !end) {
    return 'day';
  }
  const durationMs = end.getTime() - start.getTime();
  return durationMs <= 48 * 60 * 60 * 1000 ? 'hour' : 'day';
}

export function normalizeSessionStatsTimeRange(
  range: SessionStatsTimeRange | undefined,
  now = new Date()
): NormalizedSessionStatsTimeRange {
  const preset = range?.preset ?? 'last-7-days';
  if (!VALID_PRESETS.has(preset)) {
    throw new Error(`Unsupported time range preset: ${String(preset)}`);
  }

  let start: Date | null = null;
  let end: Date | null = null;

  if (preset === 'today') {
    start = startOfLocalDay(now);
    end = endOfLocalDay(now);
  } else if (preset === 'last-7-days') {
    const todayStart = startOfLocalDay(now);
    start = new Date(todayStart);
    start.setDate(todayStart.getDate() - 6);
    end = endOfLocalDay(now);
  } else if (preset === 'last-30-days') {
    const todayStart = startOfLocalDay(now);
    start = new Date(todayStart);
    start.setDate(todayStart.getDate() - 29);
    end = endOfLocalDay(now);
  } else if (preset === 'custom') {
    if (!range?.start || !range.end) {
      throw new Error('Custom time range requires both start and end dates');
    }
    start = parseLocalDateBoundary(range.start, 'start');
    end = parseLocalDateBoundary(range.end, 'end');
    if (start.getTime() > end.getTime()) {
      throw new Error('Custom time range start must be before end');
    }
  }

  return {
    preset,
    start: start ? start.toISOString() : null,
    end: end ? end.toISOString() : null,
    granularity: chooseGranularity(start, end),
  };
}

export function normalizeSessionStatsFilters(
  filters: Partial<SessionStatsFilters>,
  now = new Date()
): NormalizedSessionStatsFilters {
  const cliType = filters.cliType;
  if (!cliType) {
    throw new Error('Statistics filters require cliType');
  }
  if (!VALID_CLI_TYPES.has(cliType)) {
    throw new Error(`Unsupported cliType: ${String(cliType)}`);
  }

  return {
    cliType,
    timeRange: normalizeSessionStatsTimeRange(filters.timeRange, now),
    projectIds: filters.projectIds?.filter(Boolean) ?? [],
    models: filters.models?.filter(Boolean) ?? [],
    tools: filters.tools?.filter(Boolean) ?? [],
  };
}

export function getDefaultSessionStatsFilters(cliType: CliType = DEFAULT_CLI_TYPE): SessionStatsFilters {
  return {
    cliType,
    timeRange: { preset: 'last-7-days' },
  };
}

export function isTimestampInSessionStatsRange(
  timestamp: Date,
  range: NormalizedSessionStatsTimeRange
): boolean {
  const time = timestamp.getTime();
  if (range.start && time < new Date(range.start).getTime()) {
    return false;
  }
  if (range.end && time > new Date(range.end).getTime()) {
    return false;
  }
  return true;
}
