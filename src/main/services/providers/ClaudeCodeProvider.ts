/**
 * ClaudeCodeProvider - CLI provider for Claude Code sessions.
 *
 * Encapsulates Claude Code's specific configuration:
 * - Base path: ~/.claude/
 * - Entry types: user, assistant, system, summary, file-history-snapshot, queue-operation
 * - Compaction: summary + isCompactSummary
 * - Message tags: <local-command-stdout>, <system-reminder>, etc.
 */

import * as os from 'os';
import * as path from 'path';

import type { CliType, MessageTagConfig, EntryTypeMapping } from '@shared/types';

import {
  LOCAL_COMMAND_STDOUT_TAG,
  LOCAL_COMMAND_STDERR_TAG,
  LOCAL_COMMAND_CAVEAT_TAG,
  SYSTEM_REMINDER_TAG,
} from '../../constants/messageTags';
import type { CliProvider } from '../../types/cliProvider';

// =============================================================================
// Claude Code Provider
// =============================================================================

export class ClaudeCodeProvider implements CliProvider {
  readonly id: CliType = 'claude-code';
  readonly displayName = 'Claude Code';

  private basePathOverride: string | null = null;

  // ---------------------------------------------------------------------------
  // Path Discovery
  // ---------------------------------------------------------------------------

  /** Override the base path (for testing or custom config) */
  setBasePathOverride(basePath: string | null): void {
    this.basePathOverride = basePath;
  }

  getBasePath(): string {
    return this.basePathOverride ?? path.join(getHomeDir(), '.claude');
  }

  getProjectsBasePath(): string {
    return path.join(this.getBasePath(), 'projects');
  }

  getTodosBasePath(): string {
    return path.join(this.getBasePath(), 'todos');
  }

  // ---------------------------------------------------------------------------
  // Message Processing
  // ---------------------------------------------------------------------------

  getMessageTags(): MessageTagConfig {
    return {
      localCommandStdout: LOCAL_COMMAND_STDOUT_TAG,
      localCommandStderr: LOCAL_COMMAND_STDERR_TAG,
      localCommandCaveat: LOCAL_COMMAND_CAVEAT_TAG,
      systemReminder: SYSTEM_REMINDER_TAG,
    };
  }

  getEntryTypeMapping(): EntryTypeMapping {
    return {
      conversationalTypes: new Set(['user', 'assistant', 'system']),
      metadataTypes: new Set(['summary', 'file-history-snapshot', 'queue-operation']),
      compactionTypes: new Set(['summary']),
      typeMapping: {
        user: 'user',
        assistant: 'assistant',
        system: 'system',
        summary: 'summary',
        'file-history-snapshot': 'file-history-snapshot',
        'queue-operation': 'queue-operation',
      },
    };
  }

  getCompactionEntryTypes(): Set<string> {
    return new Set(['summary']);
  }
}

// =============================================================================
// Helpers
// =============================================================================

function getHomeDir(): string {
  const windowsHome =
    process.env.HOMEDRIVE && process.env.HOMEPATH
      ? `${process.env.HOMEDRIVE}${process.env.HOMEPATH}`
      : null;
  return process.env.HOME || process.env.USERPROFILE || windowsHome || os.homedir() || '/';
}
