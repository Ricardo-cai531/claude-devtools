/**
 * CliProvider interface - main process definition for CLI tool abstraction.
 *
 * Each CLI tool (Claude Code, CodeAgent, etc.) implements this interface
 * to provide path discovery, message processing, and classification logic.
 */

import type { CliType, MessageTagConfig, EntryTypeMapping, SubagentMetadata } from '@shared/types';

import type { ParsedMessage } from './messages';

// =============================================================================
// Message Category
// =============================================================================

/**
 * Categories for message classification.
 * Used by providers to optionally override classification logic.
 */
export type MessageCategory = 'user' | 'system' | 'compact' | 'hardNoise' | 'ai' | 'metadata';

// =============================================================================
// CliProvider Interface
// =============================================================================

/**
 * Interface for CLI tool providers.
 *
 * Encapsulates differences between CLI tools (paths, entry types, compaction
 * mechanisms, etc.) behind a unified API. Each CLI tool implements this
 * interface and registers with the ProviderRegistry.
 *
 * Message tags are shared between Claude Code and CodeAgent (same Anthropic API),
 * so getMessageTags() returns the same configuration for both.
 */
export interface CliProvider {
  /** Unique provider identifier */
  readonly id: CliType;
  /** Display name for UI */
  readonly displayName: string;

  // ---------------------------------------------------------------------------
  // Path Discovery
  // ---------------------------------------------------------------------------

  /** Get the projects base directory (e.g., ~/.claude/projects or ~/.cac/projects) */
  getProjectsBasePath(): string;
  /** Get the todos base directory */
  getTodosBasePath(): string;
  /** Get the base config directory (e.g., ~/.claude or ~/.cac) */
  getBasePath(): string;

  // ---------------------------------------------------------------------------
  // Message Processing
  // ---------------------------------------------------------------------------

  /** Get message tag configuration for classification */
  getMessageTags(): MessageTagConfig;
  /** Get entry type mapping for JSONL parsing */
  getEntryTypeMapping(): EntryTypeMapping;
  /** Get the set of entry types that indicate compaction boundaries */
  getCompactionEntryTypes(): Set<string>;

  // ---------------------------------------------------------------------------
  // Optional Overrides
  // ---------------------------------------------------------------------------

  /**
   * Optional: Custom message classification logic.
   * If not provided, the default MessageClassifier is used.
   */
  classifyMessage?(msg: ParsedMessage): MessageCategory;

  /**
   * Optional: Custom subagent metadata parsing.
   * Used by CodeAgent to read .meta.json sidecar files.
   */
  parseSubagentMetadata?(filePath: string): Promise<SubagentMetadata>;

  /**
   * Optional: Custom path encoding for project directory names.
   * If not provided, the default encodePath() is used.
   */
  encodePath?(absolutePath: string): string;

  /**
   * Optional: Custom path decoding for project directory names.
   * If not provided, the default decodePath() is used.
   */
  decodePath?(encodedPath: string): string;
}
