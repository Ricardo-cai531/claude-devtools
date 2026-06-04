import { useEffect, useMemo, useState } from 'react';

import { useStore } from '@renderer/store';
import { STATS_RANGE_OPTIONS } from '@renderer/store/slices/statsSlice-cac';
import {
  buildSessionStatsTrendSummary,
  DEFAULT_SESSION_STATS_TREND_METRIC,
  SESSION_STATS_TREND_METRICS,
} from '@renderer/utils/sessionStatsTrend-cac';
import {
  Activity,
  BarChart3,
  Bot,
  Clock,
  DollarSign,
  Hash,
  MessageSquare,
  RefreshCw,
  TerminalSquare,
  Wrench,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';

import type {
  SessionStatsModelBreakdown,
  SessionStatsProjectBreakdown,
  SessionStatsRangePreset,
  SessionStatsToolBreakdown,
} from '@shared/types';
import type {
  SessionStatsTrendMetricKey,
  SessionStatsTrendPoint,
  SessionStatsTrendSummary,
} from '@renderer/utils/sessionStatsTrend-cac';

type SortKey = 'tokens' | 'sessions' | 'messages' | 'tools' | 'cost';

function providerName(cliType: string): string {
  return cliType === 'codeagent' ? 'CodeAgent' : 'Claude Code';
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);
}

function formatCompact(value: number): string {
  return new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function formatCost(value: number): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value >= 1 ? 2 : 4,
  }).format(value);
}

// region CAC responsive statistics layout
function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'No activity';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
// endregion CAC

function toDateInput(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function defaultCustomRange(): { start: string; end: string } {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 6);
  return { start: toDateInput(start), end: toDateInput(end) };
}

const metricCards = [
  { key: 'sessions', label: 'Sessions', icon: Activity },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
  { key: 'totalTokens', label: 'Tokens', icon: Hash },
  { key: 'estimatedCostUsd', label: 'Estimated cost', icon: DollarSign },
  { key: 'toolCalls', label: 'Tool calls', icon: Wrench },
  { key: 'subagents', label: 'Subagents', icon: Bot },
] as const;

export function StatisticsView(): React.JSX.Element {
  const {
    selectedCliType,
    sessionStats,
    sessionStatsLoading,
    sessionStatsError,
    sessionStatsRange,
    sessionStatsStale,
    setSessionStatsRange,
    fetchSessionStats,
  } = useStore(
    useShallow((s) => ({
      selectedCliType: s.selectedCliType,
      sessionStats: s.sessionStats,
      sessionStatsLoading: s.sessionStatsLoading,
      sessionStatsError: s.sessionStatsError,
      sessionStatsRange: s.sessionStatsRange,
      sessionStatsStale: s.sessionStatsStale,
      setSessionStatsRange: s.setSessionStatsRange,
      fetchSessionStats: s.fetchSessionStats,
    }))
  );
  const [projectSort, setProjectSort] = useState<SortKey>('tokens');
  const [customRange, setCustomRange] = useState(defaultCustomRange);
  const [trendMetric, setTrendMetric] = useState<SessionStatsTrendMetricKey>(
    DEFAULT_SESSION_STATS_TREND_METRIC
  );

  const canFetch =
    sessionStatsRange.preset !== 'custom' || Boolean(sessionStatsRange.start && sessionStatsRange.end);

  useEffect(() => {
    if (canFetch) {
      void fetchSessionStats();
    }
  }, [canFetch, fetchSessionStats, selectedCliType, sessionStatsRange]);

  const sortedProjects = useMemo(() => {
    const projects = sessionStats?.projects ?? [];
    const getValue = (project: SessionStatsProjectBreakdown): number => {
      if (projectSort === 'sessions') return project.sessions;
      if (projectSort === 'messages') return project.messages;
      if (projectSort === 'tools') return project.toolCalls;
      if (projectSort === 'cost') return project.estimatedCostUsd;
      return project.totalTokens;
    };
    return [...projects].sort((a, b) => getValue(b) - getValue(a));
  }, [projectSort, sessionStats?.projects]);

  const isEmpty =
    !sessionStatsLoading && !sessionStatsError && (sessionStats?.totals.sessions ?? 0) === 0;
  const activeProviderName = providerName(selectedCliType);

  const selectRange = (preset: SessionStatsRangePreset): void => {
    if (preset === 'custom') {
      setSessionStatsRange({ preset, start: customRange.start, end: customRange.end });
      return;
    }
    setSessionStatsRange({ preset });
  };

  const updateCustomRange = (next: { start: string; end: string }): void => {
    setCustomRange(next);
    setSessionStatsRange({ preset: 'custom', start: next.start, end: next.end });
  };

  const trendSummary = useMemo(
    () => buildSessionStatsTrendSummary(sessionStats?.buckets ?? [], trendMetric),
    [sessionStats?.buckets, trendMetric]
  );

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-surface text-text">
      <div className="shrink-0 border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-3 px-4 py-3 sm:px-5 lg:px-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-4 shrink-0 text-text-secondary" />
              <h1 className="truncate text-sm font-semibold">Local statistics</h1>
            </div>
            <p className="mt-1 truncate text-xs text-text-muted">
              {activeProviderName} session usage
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2 xl:justify-end">
            {sessionStatsStale && !sessionStatsLoading && (
              <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-sm border border-border px-2 text-xs text-text-muted">
                <Clock className="size-3" />
                Stale
              </span>
            )}

            <button
              type="button"
              onClick={() => void fetchSessionStats()}
              className="inline-flex h-8 shrink-0 items-center gap-2 rounded-sm border border-border px-2.5 text-xs text-text-secondary transition-colors hover:border-border-emphasis hover:text-text"
              title="Refresh statistics"
            >
              <RefreshCw className={`size-3.5 ${sessionStatsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-4 sm:px-5 lg:px-6">
        <div className="mb-4 flex min-w-0 flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-wrap gap-1 rounded-sm border border-border bg-surface">
            {STATS_RANGE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => selectRange(option.value)}
                className="h-8 min-w-16 shrink-0 border-border px-3 text-xs transition-colors"
                style={{
                  backgroundColor:
                    sessionStatsRange.preset === option.value
                      ? 'var(--color-surface-raised)'
                      : 'transparent',
                  color:
                    sessionStatsRange.preset === option.value
                      ? 'var(--color-text)'
                      : 'var(--color-text-secondary)',
                  borderRight: option.value === 'all' ? '0' : '1px solid var(--color-border)',
                }}
              >
                {option.label}
              </button>
            ))}
          </div>

          {sessionStatsRange.preset === 'custom' && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <input
                type="date"
                value={customRange.start}
                onChange={(event) =>
                  updateCustomRange({ ...customRange, start: event.target.value })
                }
                className="h-8 min-w-36 rounded-sm border border-border bg-surface px-2 text-xs text-text"
              />
              <span className="text-xs text-text-muted">to</span>
              <input
                type="date"
                value={customRange.end}
                onChange={(event) =>
                  updateCustomRange({ ...customRange, end: event.target.value })
                }
                className="h-8 min-w-36 rounded-sm border border-border bg-surface px-2 text-xs text-text"
              />
            </div>
          )}
        </div>

        {sessionStatsError && (
          <div className="mb-4 rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {sessionStatsError}
          </div>
        )}

        {isEmpty && (
          <div className="rounded-sm border border-border bg-surface-raised px-5 py-10 text-center">
            <TerminalSquare className="mx-auto mb-3 size-8 text-text-muted" />
            <p className="text-sm font-medium text-text">
              No {activeProviderName} sessions in this range
            </p>
            <p className="mt-1 text-xs text-text-muted">Choose a wider time range or switch provider.</p>
          </div>
        )}

        {!isEmpty && (
          <div
            data-testid="stats-dashboard-grid"
            className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12 2xl:gap-5"
          >
            <section className="min-w-0 space-y-4 xl:col-span-8 2xl:col-span-9">
              <div
                data-testid="stats-summary-grid"
                className="grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]"
              >
                {metricCards.map((card) => {
                  const Icon = card.icon;
                  const rawValue = sessionStats?.totals[card.key] ?? 0;
                  const value =
                    card.key === 'estimatedCostUsd'
                      ? formatCost(rawValue)
                      : formatCompact(rawValue);
                  return (
                    <div
                      key={card.key}
                      className="min-h-24 min-w-0 rounded-sm border border-border bg-surface-raised p-3"
                    >
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <span className="min-w-0 text-[11px] uppercase text-text-muted">
                          {card.label}
                        </span>
                        <Icon className="size-3.5 shrink-0 text-text-muted" />
                      </div>
                      <div className="truncate text-xl font-semibold text-text">{value}</div>
                    </div>
                  );
                })}
              </div>

              <UsageTrendCurve
                summary={trendSummary}
                granularity={sessionStats?.filters.timeRange.granularity ?? 'day'}
                activeMetric={trendMetric}
                onMetricChange={setTrendMetric}
              />
            </section>

            <aside className="grid min-w-0 gap-4 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1 2xl:col-span-3">
              <div className="rounded-sm border border-border bg-surface-raised p-4">
                <h2 className="mb-3 text-xs font-semibold uppercase text-text-secondary">
                  Activity
                </h2>
                <dl className="grid gap-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">Ongoing</dt>
                    <dd className="font-medium text-text">
                      {formatNumber(sessionStats?.totals.ongoingSessions ?? 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">Last activity</dt>
                    <dd className="truncate text-right font-medium text-text">
                      {formatDateTime(sessionStats?.totals.lastActivityAt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">Scanned sessions</dt>
                    <dd className="font-medium text-text">
                      {formatNumber(sessionStats?.metadata.scannedSessions ?? 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">Warnings</dt>
                    <dd className="font-medium text-text">
                      {formatNumber(sessionStats?.metadata.warnings.length ?? 0)}
                    </dd>
                  </div>
                </dl>
              </div>

              <ModelBreakdownTable models={sessionStats?.models ?? []} />
              <ToolBreakdownTable tools={sessionStats?.tools ?? []} />
            </aside>

            <section className="min-w-0 xl:col-span-12">
              <ProjectBreakdownTable
                projects={sortedProjects}
                sortKey={projectSort}
                onSort={setProjectSort}
              />
            </section>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

// region CAC usage trend curves
function UsageTrendCurve({
  summary,
  granularity,
  activeMetric,
  onMetricChange,
}: {
  summary: SessionStatsTrendSummary;
  granularity: string;
  activeMetric: SessionStatsTrendMetricKey;
  onMetricChange: (metric: SessionStatsTrendMetricKey) => void;
}): React.JSX.Element {
  const [activePoint, setActivePoint] = useState<SessionStatsTrendPoint | null>(null);
  const selectedPoint = activePoint ?? summary.points[summary.points.length - 1] ?? null;
  const chart = buildTrendSvg(summary);

  return (
    <div className="min-w-0 rounded-sm border border-border bg-surface-raised p-4">
      <div className="mb-4 flex min-w-0 flex-col gap-3 2xl:flex-row 2xl:items-start 2xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold uppercase text-text-secondary">Usage trend</h2>
            <span className="rounded-sm border border-border px-1.5 py-0.5 text-[11px] text-text-muted">
              {granularity} buckets
            </span>
          </div>
          <p className="mt-1 truncate text-xs text-text-muted">
            {summary.metric.label} over the selected range
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap gap-1 rounded-sm border border-border bg-surface">
          {SESSION_STATS_TREND_METRICS.map((metric) => (
            <button
              key={metric.key}
              type="button"
              onClick={() => onMetricChange(metric.key)}
              className="h-8 shrink-0 border-border px-2.5 text-xs transition-colors"
              style={{
                backgroundColor:
                  activeMetric === metric.key ? 'var(--color-surface-raised)' : 'transparent',
                color:
                  activeMetric === metric.key
                    ? 'var(--color-text)'
                    : 'var(--color-text-secondary)',
                borderRight:
                  metric.key === 'estimatedCostUsd' ? '0' : '1px solid var(--color-border)',
              }}
            >
              {metric.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 grid min-w-0 gap-2 sm:grid-cols-3">
        <TrendStat label="Total" value={summary.totalLabel} />
        <TrendStat label="Peak" value={summary.peakLabel} />
        <TrendStat label="Average" value={summary.averageLabel} />
      </div>

      <div className="relative h-52 min-w-0 overflow-hidden rounded-sm border border-border/70 bg-surface px-3 py-3 md:h-60">
        {summary.isEmpty ? (
          <TrendEmptyState message="No trend buckets in this range" />
        ) : (
          <>
            <svg
              data-testid="stats-usage-trend-curve"
              className="h-full w-full"
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={`${summary.metric.label} usage trend`}
            >
              <defs>
                <linearGradient id="stats-trend-fill-cac" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="rgb(6 182 212)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="rgb(6 182 212)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={chart.gridPath} stroke="currentColor" className="text-border" strokeWidth="1" />
              <path d={chart.areaPath} fill="url(#stats-trend-fill-cac)" />
              <path
                d={chart.linePath}
                fill="none"
                stroke="rgb(6 182 212)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
              />
              {chart.points.map((point) => (
                <g key={point.source.key}>
                  <circle cx={point.x} cy={point.y} r="3" fill="rgb(6 182 212)" />
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="12"
                    fill="transparent"
                    tabIndex={0}
                    className="cursor-pointer outline-none"
                    onMouseEnter={() => setActivePoint(point.source)}
                    onFocus={() => setActivePoint(point.source)}
                    onMouseLeave={() => setActivePoint(null)}
                    onBlur={() => setActivePoint(null)}
                  />
                </g>
              ))}
            </svg>

            {summary.isZero && (
              <div className="absolute inset-x-3 top-3 rounded-sm border border-border bg-surface-raised/90 px-3 py-2 text-xs text-text-muted">
                No activity recorded for {summary.metric.valueLabel} in this range.
              </div>
            )}
          </>
        )}
      </div>

      {selectedPoint && (
        <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
          <span className="truncate text-text-muted">{selectedPoint.label}</span>
          <span className="font-medium text-text">
            {selectedPoint.formattedValue} {summary.metric.valueLabel}
          </span>
        </div>
      )}
    </div>
  );
}

function TrendStat({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-sm border border-border bg-surface px-3 py-2">
      <div className="text-[11px] uppercase text-text-muted">{label}</div>
      <div className="mt-1 truncate text-sm font-semibold text-text">{value}</div>
    </div>
  );
}

function TrendEmptyState({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex h-full items-center justify-center text-center">
      <div>
        <Activity className="mx-auto mb-2 size-7 text-text-muted" />
        <p className="text-xs font-medium text-text-secondary">{message}</p>
      </div>
    </div>
  );
}

function buildTrendSvg(summary: SessionStatsTrendSummary): {
  width: number;
  height: number;
  linePath: string;
  areaPath: string;
  gridPath: string;
  points: Array<{ x: number; y: number; source: SessionStatsTrendPoint }>;
} {
  const width = 720;
  const height = 220;
  const padding = { top: 18, right: 10, bottom: 18, left: 10 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const divisor = Math.max(summary.points.length - 1, 1);

  const points = summary.points.map((point, index) => {
    const x = padding.left + (innerWidth * index) / divisor;
    const ratio = summary.max === 0 ? 0 : point.value / summary.max;
    const y = padding.top + innerHeight - ratio * innerHeight;
    return { x, y, source: point };
  });

  if (points.length === 0) {
    return {
      width,
      height,
      linePath: '',
      areaPath: '',
      gridPath: '',
      points,
    };
  }

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
  const baseline = padding.top + innerHeight;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${baseline.toFixed(
    2
  )} L ${points[0].x.toFixed(2)} ${baseline.toFixed(2)} Z`;
  const gridPath = [0, 0.5, 1]
    .map((ratio) => {
      const y = padding.top + innerHeight * ratio;
      return `M ${padding.left} ${y.toFixed(2)} H ${(width - padding.right).toFixed(2)}`;
    })
    .join(' ');

  return { width, height, linePath, areaPath, gridPath, points };
}
// endregion CAC

function ProjectBreakdownTable({
  projects,
  sortKey,
  onSort,
}: {
  projects: SessionStatsProjectBreakdown[];
  sortKey: SortKey;
  onSort: (key: SortKey) => void;
}): React.JSX.Element {
  return (
    <div className="min-w-0 overflow-hidden rounded-sm border border-border bg-surface-raised">
      <TableHeader title="Projects" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-border text-text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Project</th>
              <SortHeader active={sortKey === 'sessions'} onClick={() => onSort('sessions')}>
                Sessions
              </SortHeader>
              <SortHeader active={sortKey === 'messages'} onClick={() => onSort('messages')}>
                Messages
              </SortHeader>
              <SortHeader active={sortKey === 'tokens'} onClick={() => onSort('tokens')}>
                Tokens
              </SortHeader>
              <SortHeader active={sortKey === 'tools'} onClick={() => onSort('tools')}>
                Tools
              </SortHeader>
              <SortHeader active={sortKey === 'cost'} onClick={() => onSort('cost')}>
                Cost
              </SortHeader>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.projectId} className="border-b border-border/60 last:border-0">
                <td className="max-w-[260px] px-3 py-2">
                  <div className="truncate font-medium text-text">{project.projectName}</div>
                  <div className="truncate font-mono text-[10px] text-text-muted">
                    {project.projectPath}
                  </div>
                </td>
                <td className="px-3 py-2 text-text-secondary">{formatNumber(project.sessions)}</td>
                <td className="px-3 py-2 text-text-secondary">{formatNumber(project.messages)}</td>
                <td className="px-3 py-2 text-text-secondary">{formatCompact(project.totalTokens)}</td>
                <td className="px-3 py-2 text-text-secondary">{formatNumber(project.toolCalls)}</td>
                <td className="px-3 py-2 text-text-secondary">
                  {formatCost(project.estimatedCostUsd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortHeader({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <th className="px-3 py-2 font-medium">
      <button
        type="button"
        onClick={onClick}
        className={active ? 'text-text' : 'text-text-muted hover:text-text-secondary'}
      >
        {children}
      </button>
    </th>
  );
}

function TableHeader({ title }: { title: string }): React.JSX.Element {
  return (
    <div className="border-b border-border px-3 py-2">
      <h2 className="text-xs font-semibold uppercase text-text-secondary">{title}</h2>
    </div>
  );
}

function ModelBreakdownTable({
  models,
}: {
  models: SessionStatsModelBreakdown[];
}): React.JSX.Element {
  return (
    <div className="min-w-0 overflow-hidden rounded-sm border border-border bg-surface-raised">
      <TableHeader title="Models" />
      <table className="w-full text-left text-xs">
        <tbody>
          {models.map((model) => (
            <tr key={model.model} className="border-b border-border/60 last:border-0">
              <td className="max-w-[180px] truncate px-3 py-2 font-mono text-text">{model.model}</td>
              <td className="px-3 py-2 text-right text-text-secondary">
                {formatCompact(model.totalTokens)}
              </td>
              <td className="px-3 py-2 text-right text-text-muted">
                {formatNumber(model.sessions)} sessions
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ToolBreakdownTable({
  tools,
}: {
  tools: SessionStatsToolBreakdown[];
}): React.JSX.Element {
  return (
    <div className="min-w-0 overflow-hidden rounded-sm border border-border bg-surface-raised">
      <TableHeader title="Tools" />
      <table className="w-full text-left text-xs">
        <tbody>
          {tools.map((tool) => (
            <tr key={tool.toolName} className="border-b border-border/60 last:border-0">
              <td className="max-w-[180px] truncate px-3 py-2 font-mono text-text">{tool.toolName}</td>
              <td className="px-3 py-2 text-right text-text-secondary">
                {formatNumber(tool.calls)} calls
              </td>
              <td className="px-3 py-2 text-right text-text-muted">
                {formatNumber(tool.sessions)} sessions
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
