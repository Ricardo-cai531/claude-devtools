import { readFileSync } from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

// region CAC responsive statistics layout
describe('StatisticsView responsive layout', () => {
  const filePath = path.resolve(
    __dirname,
    '../../../src/renderer/components/stats/StatisticsView-cac.tsx'
  );
  const content = readFileSync(filePath, 'utf-8');

  it('uses a responsive dashboard grid instead of a single-column stack', () => {
    expect(content).toContain('data-testid="stats-dashboard-grid"');
    expect(content).toContain('xl:grid-cols-12');
    expect(content).toContain('xl:col-span-8');
    expect(content).toContain('xl:col-span-4');
    expect(content).toContain('[grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]');
  });

  it('centers statistics content like settings and dashboard views', () => {
    expect(content).toContain('flex h-full min-w-0 flex-1 flex-col');
    expect(content).toContain('flex-1 overflow-auto');
    expect(content).toContain('mx-auto flex w-full max-w-7xl');
    expect(content).toContain('mx-auto w-full max-w-7xl');
  });

  it('keeps the toolbar and custom date inputs wrap-friendly', () => {
    expect(content).toContain('lg:flex-row lg:flex-wrap');
    expect(content).toContain('flex min-w-0 flex-wrap gap-1');
    expect(content).toContain('flex min-w-0 flex-wrap items-center gap-2');
  });

  it('preserves CodeAgent provider copy in the statistics view', () => {
    expect(content).toContain("cliType === 'codeagent' ? 'CodeAgent' : 'Claude Code'");
    expect(content).toContain('No {activeProviderName} sessions in this range');
  });

  it('renders the CAC usage trend curve inside the full-width stats layout', () => {
    expect(content).toContain('data-testid="stats-usage-trend-curve"');
    expect(content).toContain('SESSION_STATS_TREND_METRICS.map');
    expect(content).toContain('buildSessionStatsTrendSummary(sessionStats?.buckets ?? [], trendMetric)');
    expect(content).toContain('preserveAspectRatio="none"');
  });
});
// endregion CAC
