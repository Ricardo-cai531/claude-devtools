/**
 * CodeAgentProvider - CLI provider for CodeAgent sessions.
 *
 * Encapsulates CodeAgent's specific configuration:
 * - Base path: ~/.cac/ (overridable via CODEAGENT_STATE_DIR / CODEAGENT3_CONFIG_DIR)
 * - Entry types: Same as Claude Code + 20+ extra types
 * - Compaction: marble-origami-commit / marble-origami-snapshot
 * - Message tags: Same as Claude Code (shared Anthropic API)
 * - Subagent metadata: .meta.json sidecar files + remote-agents/
 * - Path encoding: sanitizePath() with 200-char truncation + hash
 *
 * Based on analysis of CodeAgent CLI source code at:
 * - src/constants/brand-cac.ts (base paths)
 * - src/types/logs.ts (entry types)
 * - src/utils/sessionStorage.ts (storage logic)
 * - src/utils/sessionStoragePortable.ts (sanitizePath)
 */

import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

import type {
  CliType,
  MessageTagConfig,
  EntryTypeMapping,
  SubagentMetadata,
  AgentMetadata,
  RemoteAgentMetadata,
} from '@shared/types';

import {
  LOCAL_COMMAND_STDOUT_TAG,
  LOCAL_COMMAND_STDERR_TAG,
  LOCAL_COMMAND_CAVEAT_TAG,
  SYSTEM_REMINDER_TAG,
} from '../../constants/messageTags';
import type { CliProvider } from '../../types/cliProvider';

// =============================================================================
// Constants
// =============================================================================

/** Maximum length for sanitized path segments (from CodeAgent source) */
const MAX_SANITIZED_LENGTH = 200;

/** CodeAgent config directory name */
const CAC_CONFIG_DIR = '.cac';

// region CAC web folder configuration
let codeAgentBasePathOverride: string | null = null;

export function setCodeAgentBasePathOverride(basePath: string | null | undefined): void {
  codeAgentBasePathOverride = basePath ?? null;
}

export function getAutoDetectedCodeAgentBasePath(): string {
  return resolveCodeAgentBasePath();
}
// endregion CAC

// =============================================================================
// CodeAgent Provider
// =============================================================================

export class CodeAgentProvider implements CliProvider {
  readonly id: CliType = 'codeagent';
  readonly displayName = 'CodeAgent';

  // ---------------------------------------------------------------------------
  // Path Discovery
  // ---------------------------------------------------------------------------

  /**
   * Get the CodeAgent base path with environment variable support.
   *
   * Priority (from CodeAgent source: src/constants/brand-cac.ts, src/utils/sessionStorage.ts):
   * 1. CODEAGENT_STATE_DIR — direct state directory
   * 2. CODEAGENT3_CONFIG_DIR — config directory
   * 3. Default: ~/.cac/
   */
  getBasePath(): string {
    // region CAC web folder configuration
    if (codeAgentBasePathOverride) {
      return codeAgentBasePathOverride;
    }
    // endregion CAC

    return resolveCodeAgentBasePath();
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

  /**
   * Same message tags as Claude Code.
   * Both CLI tools share the same Anthropic API and XML tag system.
   */
  getMessageTags(): MessageTagConfig {
    return {
      localCommandStdout: LOCAL_COMMAND_STDOUT_TAG,
      localCommandStderr: LOCAL_COMMAND_STDERR_TAG,
      localCommandCaveat: LOCAL_COMMAND_CAVEAT_TAG,
      systemReminder: SYSTEM_REMINDER_TAG,
    };
  }

  /**
   * Entry type mapping including all CodeAgent-specific types.
   *
   * Based on src/types/logs.ts Entry union type from CodeAgent source.
   */
  getEntryTypeMapping(): EntryTypeMapping {
    const conversationalTypes = new Set(['user', 'assistant', 'system']);

    const metadataTypes = new Set([
      // Claude Code compatible
      'summary',
      'file-history-snapshot',
      'queue-operation',
      // CodeAgent-specific metadata
      'custom-title',
      'ai-title',
      'last-prompt',
      'task-summary',
      'tag',
      'agent-name',
      'agent-color',
      'agent-setting',
      'pr-link',
      'mode',
      'worktree-state',
      'thread-goal',
      'pending-goal-replacement',
      'content-replacement',
      'attribution-snapshot',
      'speculation-accept',
    ]);

    const compactionTypes = new Set(['marble-origami-commit', 'marble-origami-snapshot']);

    const typeMapping: Record<string, string> = {
      // Core types (same as Claude Code)
      user: 'user',
      assistant: 'assistant',
      system: 'system',
      summary: 'summary',
      'file-history-snapshot': 'file-history-snapshot',
      'queue-operation': 'queue-operation',
      // CodeAgent compaction types
      'marble-origami-commit': 'summary',
      'marble-origami-snapshot': 'summary',
    };

    return { conversationalTypes, metadataTypes, compactionTypes, typeMapping };
  }

  /**
   * CodeAgent uses marble-origami-* entry types for compaction,
   * instead of Claude Code's summary + isCompactSummary.
   */
  getCompactionEntryTypes(): Set<string> {
    return new Set(['marble-origami-commit', 'marble-origami-snapshot']);
  }

  // ---------------------------------------------------------------------------
  // Subagent Metadata Parsing
  // ---------------------------------------------------------------------------

  /**
   * Parse CodeAgent's .meta.json sidecar files for subagent metadata.
   *
   * Supports two file types:
   * - agent-<id>.meta.json → AgentMetadata
   * - remote-agent-<taskId>.meta.json → RemoteAgentMetadata
   */
  async parseSubagentMetadata(filePath: string): Promise<SubagentMetadata> {
    const filename = path.basename(filePath);

    try {
      const content = await fs.promises.readFile(filePath, 'utf-8');
      const data = JSON.parse(content);

      if (filename.startsWith('remote-agent-')) {
        return { remote: data as RemoteAgentMetadata };
      }

      return { agent: data as AgentMetadata };
    } catch {
      // Return empty metadata if file doesn't exist or is invalid
      return {};
    }
  }

  // ---------------------------------------------------------------------------
  // Path Encoding
  // ---------------------------------------------------------------------------

  /**
   * CodeAgent's sanitizePath() for encoding project paths.
   *
   * From CodeAgent source (src/utils/sessionStoragePortable.ts):
   * - Replaces all non-alphanumeric characters with hyphens
   * - Truncates to MAX_SANITIZED_LENGTH and appends hash if too long
   */
  encodePath(absolutePath: string): string {
    if (!absolutePath) return '';

    const sanitized = absolutePath.replace(/[^a-zA-Z0-9]/g, '-');

    if (sanitized.length <= MAX_SANITIZED_LENGTH) {
      return sanitized.startsWith('-') ? sanitized : `-${sanitized}`;
    }

    // Long path: truncate and append hash
    const hash = simpleHash(absolutePath);
    const truncated = sanitized.slice(0, MAX_SANITIZED_LENGTH);
    return `${truncated}-${hash}`;
  }

  /**
   * Decode CodeAgent's encoded path.
   * Best-effort like Claude Code's decodePath, lossy for paths with dashes.
   */
  decodePath(encodedName: string): string {
    if (!encodedName) return '';

    // Remove leading dash if present
    const withoutLeadingDash = encodedName.startsWith('-') ? encodedName.slice(1) : encodedName;

    // Replace dashes with slashes (lossy for paths containing dashes)
    return `/${withoutLeadingDash.replace(/-/g, '/')}`;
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

// region CAC web folder configuration
function resolveCodeAgentBasePath(): string {
  const stateDir = process.env.CODEAGENT_STATE_DIR?.trim();
  if (stateDir && path.isAbsolute(stateDir)) {
    return stateDir;
  }

  const configDir = process.env.CODEAGENT3_CONFIG_DIR?.trim();
  if (configDir && path.isAbsolute(configDir)) {
    return configDir;
  }

  return path.join(getHomeDir(), CAC_CONFIG_DIR);
}
// endregion CAC

/**
 * Simple hash function matching CodeAgent's simpleHash().
 * Used for truncating long sanitized paths.
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0; // Convert to 32-bit integer
  }
  return (hash >>> 0).toString(36); // Unsigned, base36
}
