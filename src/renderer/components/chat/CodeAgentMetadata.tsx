/**
 * CodeAgentMetadata - Displays CodeAgent-specific session metadata.
 *
 * Shows:
 * - PR link (clickable with PR number badge)
 * - Custom/AI title (if different from default)
 * - Tag badge
 * - Mode indicator (coordinator/normal)
 * - Thread goal
 */

import { api } from '@renderer/api';
import { ExternalLink, GitPullRequest, Tag, Target, Zap } from 'lucide-react';
import type { CodeAgentSessionMetadata } from '@shared/types';

interface CodeAgentMetadataProps {
  metadata: CodeAgentSessionMetadata;
}

export function CodeAgentMetadata({ metadata }: CodeAgentMetadataProps): React.JSX.Element | null {
  const hasContent =
    metadata.prLink ||
    metadata.customTitle ||
    metadata.aiTitle ||
    metadata.tag ||
    metadata.mode ||
    metadata.threadGoal;

  if (!hasContent) {
    return null;
  }

  const handlePrClick = (): void => {
    if (metadata.prLink?.prUrl) {
      void api.openExternal(metadata.prLink.prUrl);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 py-2">
      {/* PR Link */}
      {metadata.prLink && (
        <button
          onClick={handlePrClick}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:opacity-80"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <GitPullRequest className="size-3.5" style={{ color: '#a855f7' }} />
          <span className="font-mono">#{metadata.prLink.prNumber}</span>
          <ExternalLink className="size-3 opacity-60" />
        </button>
      )}

      {/* Mode indicator */}
      {metadata.mode === 'coordinator' && (
        <span
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium"
          style={{
            backgroundColor: 'rgba(34, 197, 94, 0.15)',
            color: '#22c55e',
            border: '1px solid rgba(34, 197, 94, 0.3)',
          }}
        >
          <Zap className="size-3.5" />
          Coordinator
        </span>
      )}

      {/* Tag badge */}
      {metadata.tag && (
        <span
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <Tag className="size-3.5" style={{ color: 'var(--color-text-muted)' }} />
          {metadata.tag}
        </span>
      )}

      {/* Custom title */}
      {metadata.customTitle && (
        <span
          className="inline-flex items-center rounded-md px-2 py-1 text-xs font-medium"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text)',
          }}
        >
          {metadata.customTitle}
        </span>
      )}

      {/* Thread goal */}
      {metadata.threadGoal && (
        <span
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-muted)',
          }}
        >
          <Target className="size-3.5" />
          <span className="max-w-xs truncate">{metadata.threadGoal}</span>
        </span>
      )}
    </div>
  );
}
