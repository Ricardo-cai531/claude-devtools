/**
 * MessageClassifier service - Classifies messages into categories for chunk building.
 *
 * Categories:
 * - User: Genuine user input (creates UserChunk, renders RIGHT)
 * - System: Command output <local-command-stdout> (creates SystemChunk, renders LEFT)
 * - Compact: Summary messages from conversation compaction
 * - Hard Noise: Filtered out entirely (system metadata, caveats, reminders)
 * - AI: All other messages grouped into AIChunks (renders LEFT)
 * - Metadata: CodeAgent-specific metadata entries (no chunks generated)
 */

import {
  isParsedCompactMessage,
  isParsedHardNoiseMessage,
  isParsedSystemChunkMessage,
  isParsedUserChunkMessage,
  type MessageCategory,
  type ParsedMessage,
} from '@main/types';
import type { CliType } from '@shared/types';
import { DEFAULT_CLI_TYPE } from '@shared/types';

import { providerRegistry } from '../providers';

/**
 * Result of classifying a message.
 */
export interface ClassifiedMessage {
  message: ParsedMessage;
  category: MessageCategory;
}

/**
 * Classify all messages into categories.
 */
export function classifyMessages(
  messages: ParsedMessage[],
  cliType?: CliType
): ClassifiedMessage[] {
  return messages.map((message) => ({
    message,
    category: categorizeMessage(message, cliType),
  }));
}

/**
 * Categorize a single message into one of five categories.
 */
function categorizeMessage(message: ParsedMessage, cliType?: CliType): MessageCategory {
  const provider = providerRegistry.get(cliType ?? DEFAULT_CLI_TYPE);
  const compactionTypes = provider.getCompactionEntryTypes();
  const entryMapping = provider.getEntryTypeMapping();

  // Check hard noise first (filtered out)
  if (isParsedHardNoiseMessage(message)) {
    return 'hardNoise';
  }

  // Check compact summary (before system/user to catch it early)
  // Use provider's compaction types instead of just isCompactSummary
  if (isParsedCompactMessage(message) || compactionTypes.has(message.type)) {
    return 'compact';
  }

  // Check if this is a metadata-only entry type (CodeAgent-specific)
  if (entryMapping.metadataTypes.has(message.type)) {
    return 'metadata';
  }

  // Check system (command output)
  if (isParsedSystemChunkMessage(message)) {
    return 'system';
  }

  // Check user (real user input)
  if (isParsedUserChunkMessage(message)) {
    return 'user';
  }

  // Everything else is AI (assistant messages, tool results, etc.)
  return 'ai';
}
