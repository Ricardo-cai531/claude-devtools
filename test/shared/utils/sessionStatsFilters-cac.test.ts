import { describe, expect, it } from 'vitest';

import {
  isTimestampInSessionStatsRange,
  normalizeSessionStatsFilters,
  normalizeSessionStatsTimeRange,
} from '../../../src/shared/utils/sessionStatsFilters-cac';

describe('sessionStatsFilters-cac', () => {
  const now = new Date(2026, 5, 4, 15, 30, 0, 0);

  it('requires cliType when normalizing filters', () => {
    expect(() => normalizeSessionStatsFilters({}, now)).toThrow('cliType');
  });

  it('rejects unsupported cliType values', () => {
    expect(() =>
      normalizeSessionStatsFilters({ cliType: 'other' as 'claude-code' }, now)
    ).toThrow('Unsupported cliType');
  });

  it('normalizes today to local day boundaries', () => {
    const range = normalizeSessionStatsTimeRange({ preset: 'today' }, now);

    expect(range.start).toBe(new Date(2026, 5, 4, 0, 0, 0, 0).toISOString());
    expect(range.end).toBe(new Date(2026, 5, 4, 23, 59, 59, 999).toISOString());
    expect(range.granularity).toBe('hour');
  });

  it('normalizes last 7 days as seven local calendar days', () => {
    const range = normalizeSessionStatsTimeRange({ preset: 'last-7-days' }, now);

    expect(range.start).toBe(new Date(2026, 4, 29, 0, 0, 0, 0).toISOString());
    expect(range.end).toBe(new Date(2026, 5, 4, 23, 59, 59, 999).toISOString());
    expect(range.granularity).toBe('day');
  });

  it('normalizes custom date-only ranges inclusively', () => {
    const range = normalizeSessionStatsTimeRange(
      { preset: 'custom', start: '2026-06-01', end: '2026-06-03' },
      now
    );

    expect(range.start).toBe(new Date(2026, 5, 1, 0, 0, 0, 0).toISOString());
    expect(range.end).toBe(new Date(2026, 5, 3, 23, 59, 59, 999).toISOString());
  });

  it('rejects custom ranges without both boundaries', () => {
    expect(() =>
      normalizeSessionStatsTimeRange({ preset: 'custom', start: '2026-06-01' }, now)
    ).toThrow('both start and end');
  });

  it('rejects inverted custom ranges', () => {
    expect(() =>
      normalizeSessionStatsTimeRange(
        { preset: 'custom', start: '2026-06-04', end: '2026-06-01' },
        now
      )
    ).toThrow('start must be before end');
  });

  it('keeps all-time ranges open-ended', () => {
    const range = normalizeSessionStatsTimeRange({ preset: 'all' }, now);

    expect(range.start).toBeNull();
    expect(range.end).toBeNull();
    expect(range.granularity).toBe('day');
  });

  it('checks timestamps against normalized ranges', () => {
    const range = normalizeSessionStatsTimeRange(
      { preset: 'custom', start: '2026-06-01', end: '2026-06-03' },
      now
    );

    expect(isTimestampInSessionStatsRange(new Date(2026, 5, 2, 12), range)).toBe(true);
    expect(isTimestampInSessionStatsRange(new Date(2026, 5, 4, 0), range)).toBe(false);
  });
});
