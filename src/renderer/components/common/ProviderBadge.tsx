/**
 * ProviderBadge - Shows provider badge in session details.
 *
 * Displays a small badge indicating which CLI provider a session belongs to.
 */

import type { CliType } from '@shared/types';

interface ProviderBadgeProps {
  cliType: CliType;
  displayName?: string;
}

const PROVIDER_COLORS: Record<CliType, string> = {
  'claude-code': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  codeagent: 'bg-green-500/20 text-green-400 border-green-500/30',
};

const PROVIDER_LABELS: Record<CliType, string> = {
  'claude-code': 'Claude Code',
  codeagent: 'CodeAgent',
};

export function ProviderBadge({ cliType, displayName }: ProviderBadgeProps) {
  const colorClass = PROVIDER_COLORS[cliType] ?? PROVIDER_COLORS['claude-code'];
  const label = displayName ?? PROVIDER_LABELS[cliType] ?? cliType;

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${colorClass}`}
    >
      {label}
    </span>
  );
}
