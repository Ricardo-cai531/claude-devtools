import type { SessionStatsBucket } from '@shared/types';

// region CAC usage trend curves
export type SessionStatsTrendMetricKey =
  | 'sessions'
  | 'messages'
  | 'toolCalls'
  | 'totalTokens'
  | 'estimatedCostUsd';

export interface SessionStatsTrendMetric {
  key: SessionStatsTrendMetricKey;
  label: string;
  shortLabel: string;
  valueLabel: string;
  format: 'count' | 'compact' | 'cost';
}

export interface SessionStatsTrendPoint {
  key: string;
  label: string;
  value: number;
  formattedValue: string;
}

export interface SessionStatsTrendSummary {
  metric: SessionStatsTrendMetric;
  points: SessionStatsTrendPoint[];
  total: number;
  peak: number;
  average: number;
  max: number;
  totalLabel: string;
  peakLabel: string;
  averageLabel: string;
  isEmpty: boolean;
  isZero: boolean;
}

export const SESSION_STATS_TREND_METRICS: SessionStatsTrendMetric[] = [
  { key: 'totalTokens', label: 'Tokens', shortLabel: 'Tokens', valueLabel: 'tokens', format: 'compact' },
  { key: 'sessions', label: 'Sessions', shortLabel: 'Sessions', valueLabel: 'sessions', format: 'count' },
  { key: 'messages', label: 'Messages', shortLabel: 'Messages', valueLabel: 'messages', format: 'compact' },
  { key: 'toolCalls', label: 'Tool calls', shortLabel: 'Tools', valueLabel: 'tool calls', format: 'count' },
  { key: 'estimatedCostUsd', label: 'Estimated cost', shortLabel: 'Cost', valueLabel: 'estimated cost', format: 'cost' },
];

export const DEFAULT_SESSION_STATS_TREND_METRIC: SessionStatsTrendMetricKey = 'totalTokens';

const MAX_TREND_POINTS = 80;

export function formatSessionStatsTrendValue(
  value: number,
  format: SessionStatsTrendMetric['format']
): string {
  if (format === 'cost') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: value >= 1 ? 2 : 4,
    }).format(value);
  }

  if (format === 'compact') {
    return new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  }

  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
}

export function getSessionStatsTrendMetric(
  key: SessionStatsTrendMetricKey
): SessionStatsTrendMetric {
  return (
    SESSION_STATS_TREND_METRICS.find((metric) => metric.key === key) ??
    SESSION_STATS_TREND_METRICS[0]
  );
}

export function buildSessionStatsTrendSummary(
  buckets: SessionStatsBucket[],
  metricKey: SessionStatsTrendMetricKey,
  maxPoints = MAX_TREND_POINTS
): SessionStatsTrendSummary {
  const metric = getSessionStatsTrendMetric(metricKey);
  const sampledBuckets = buckets.slice(-maxPoints);
  const points = sampledBuckets.map((bucket) => {
    const value = bucket[metric.key] ?? 0;
    return {
      key: bucket.key,
      label: bucket.label,
      value,
      formattedValue: formatSessionStatsTrendValue(value, metric.format),
    };
  });

  const total = points.reduce((sum, point) => sum + point.value, 0);
  const peak = points.reduce((max, point) => Math.max(max, point.value), 0);
  const average = points.length === 0 ? 0 : total / points.length;
  const max = Math.max(peak, 1);

  return {
    metric,
    points,
    total,
    peak,
    average,
    max,
    totalLabel: formatSessionStatsTrendValue(total, metric.format),
    peakLabel: formatSessionStatsTrendValue(peak, metric.format),
    averageLabel: formatSessionStatsTrendValue(average, metric.format),
    isEmpty: points.length === 0,
    isZero: points.length > 0 && total === 0,
  };
}
// endregion CAC
