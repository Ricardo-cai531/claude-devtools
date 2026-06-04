import { describe, expect, it } from 'vitest';

import {
  buildSessionStatsTrendSummary,
  formatSessionStatsTrendValue,
} from '../../../src/renderer/utils/sessionStatsTrend-cac';

import type { SessionStatsBucket } from '../../../src/shared/types';

function bucket(overrides: Partial<SessionStatsBucket>): SessionStatsBucket {
  return {
    key: '2026-06-04',
    label: 'Jun 4',
    start: '2026-06-04T00:00:00.000Z',
    end: '2026-06-04T23:59:59.999Z',
    sessions: 0,
    messages: 0,
    toolCalls: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    ...overrides,
  };
}

// region CAC usage trend curves
describe('sessionStatsTrend-cac', () => {
  it('derives token trend totals, peak, average, and max', () => {
    const summary = buildSessionStatsTrendSummary(
      [
        bucket({ key: 'a', label: 'A', totalTokens: 100 }),
        bucket({ key: 'b', label: 'B', totalTokens: 300 }),
      ],
      'totalTokens'
    );

    expect(summary.metric.key).toBe('totalTokens');
    expect(summary.points.map((point) => point.value)).toEqual([100, 300]);
    expect(summary.total).toBe(400);
    expect(summary.peak).toBe(300);
    expect(summary.average).toBe(200);
    expect(summary.max).toBe(300);
    expect(summary.isEmpty).toBe(false);
    expect(summary.isZero).toBe(false);
  });

  it('supports tool call and cost metrics', () => {
    const tools = buildSessionStatsTrendSummary(
      [bucket({ toolCalls: 3 }), bucket({ toolCalls: 2 })],
      'toolCalls'
    );
    const cost = buildSessionStatsTrendSummary(
      [bucket({ estimatedCostUsd: 0.01234 })],
      'estimatedCostUsd'
    );

    expect(tools.total).toBe(5);
    expect(tools.totalLabel).toBe('5');
    expect(cost.total).toBe(0.01234);
    expect(cost.totalLabel).toContain('$');
  });

  it('handles empty and all-zero buckets without fake movement', () => {
    const empty = buildSessionStatsTrendSummary([], 'sessions');
    const zero = buildSessionStatsTrendSummary([bucket({ sessions: 0 })], 'sessions');

    expect(empty.isEmpty).toBe(true);
    expect(empty.max).toBe(1);
    expect(zero.isEmpty).toBe(false);
    expect(zero.isZero).toBe(true);
    expect(zero.max).toBe(1);
  });

  it('limits very large ranges to recent points', () => {
    const buckets = Array.from({ length: 90 }, (_, index) =>
      bucket({ key: String(index), label: String(index), messages: index })
    );

    const summary = buildSessionStatsTrendSummary(buckets, 'messages');

    expect(summary.points).toHaveLength(80);
    expect(summary.points[0].key).toBe('10');
    expect(summary.points[79].key).toBe('89');
  });

  it('formats compact and cost values', () => {
    expect(formatSessionStatsTrendValue(1200, 'compact')).toBe('1.2K');
    expect(formatSessionStatsTrendValue(0.0045, 'cost')).toContain('$');
  });
});
// endregion CAC
