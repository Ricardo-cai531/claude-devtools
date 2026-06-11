/**
 * CLI Provider types - shared between main and renderer processes.
 *
 * These types define the abstraction layer for supporting multiple
 * CLI tools (Claude Code, CodeAgent, etc.) in the session visualization.
 */

// =============================================================================
// CliType
// =============================================================================

/**
 * Union type of all supported CLI tool identifiers.
 * Add new CLI tools here when extending provider support.
 */
// region CAC OpenCode provider identifier
export type CliType = 'claude-code' | 'codeagent' | 'opencode';
// endregion CAC

/** Default CLI type when none is specified */
export const DEFAULT_CLI_TYPE: CliType = 'claude-code';

// =============================================================================
// Message Tags
// =============================================================================

/**
 * Configuration for XML message tags used in message classification.
 *
 * Both Claude Code and CodeAgent share the same XML tag system
 * (confirmed via source code analysis of both CLI tools).
 */
export interface MessageTagConfig {
  /** Local command stdout wrapper tag */
  localCommandStdout: string;
  /** Local command stderr wrapper tag */
  localCommandStderr: string;
  /** Local command caveat wrapper tag */
  localCommandCaveat: string;
  /** System reminder wrapper tag */
  systemReminder: string;
}

// =============================================================================
// Entry Type Mapping
// =============================================================================

/**
 * Configuration for how JSONL entry types map to internal message types.
 * Each provider defines which entry types it supports and how they map.
 */
export interface EntryTypeMapping {
  /** Set of entry types that should be treated as conversational (user/assistant/system) */
  conversationalTypes: Set<string>;
  /** Set of entry types that are metadata-only (no chunks generated) */
  metadataTypes: Set<string>;
  /** Set of entry types that indicate compaction boundaries */
  compactionTypes: Set<string>;
  /** Map from entry type to the internal MessageType it should be parsed as */
  typeMapping: Record<string, string>;
}

// =============================================================================
// Subagent Metadata
// =============================================================================

/**
 * Local agent metadata from CodeAgent's .meta.json sidecar files.
 * Claude Code stores this information inline in JSONL entries.
 */
export interface AgentMetadata {
  /** Agent type (e.g., 'codeagent-guide', 'verification') */
  agentType: string;
  /** Worktree isolation path if spawned with worktree */
  worktreePath?: string;
  /** Original task description */
  description?: string;
}

/**
 * Remote agent metadata from CodeAgent's remote-agents/ directory.
 * Only applicable to CodeAgent provider.
 */
export interface RemoteAgentMetadata {
  /** Task ID */
  taskId: string;
  /** CCR task type */
  remoteTaskType: string;
  /** CCR session ID */
  sessionId: string;
  /** Task title */
  title: string;
  /** Execution command */
  command: string;
  /** Spawn timestamp */
  spawnedAt: number;
  /** Associated tool_use ID */
  toolUseId?: string;
  /** Whether this is a long-running task */
  isLongRunning?: boolean;
  /** Whether this is an ultraplan task */
  isUltraplan?: boolean;
  /** Whether this is a remote review */
  isRemoteReview?: boolean;
  /** Extended remote task metadata */
  remoteTaskMetadata?: Record<string, unknown>;
}

/**
 * Combined subagent metadata from various sources.
 */
export interface SubagentMetadata {
  /** Local agent metadata (from .meta.json sidecar or inline) */
  agent?: AgentMetadata;
  /** Remote agent metadata (from remote-agents/ directory) */
  remote?: RemoteAgentMetadata;
}

// =============================================================================
// CodeAgent Session Metadata
// =============================================================================

/**
 * Extra session metadata extracted from CodeAgent-specific entry types.
 * These are not present in Claude Code sessions.
 */
export interface CodeAgentSessionMetadata {
  /** User-set session title from custom-title entry */
  customTitle?: string;
  /** AI-generated title from ai-title entry */
  aiTitle?: string;
  /** Last user prompt from last-prompt entry */
  lastPrompt?: string;
  /** Periodic task summary from task-summary entry */
  taskSummary?: string;
  /** Session tag from tag entry */
  tag?: string;
  /** Agent name from agent-name entry */
  agentName?: string;
  /** Agent color from agent-color entry */
  agentColor?: string;
  /** Agent setting from agent-setting entry */
  agentSetting?: string;
  /** GitHub PR link from pr-link entry */
  prLink?: {
    prNumber: number;
    prUrl: string;
    prRepository: string;
  };
  /** Session mode from mode entry */
  mode?: 'coordinator' | 'normal';
  /** Worktree state from worktree-state entry */
  worktreeState?: {
    originalCwd: string;
    worktreePath: string;
    worktreeName: string;
    worktreeBranch: string;
    originalBranch: string;
    sessionId: string;
  };
  /** Current thread goal from thread-goal entry */
  threadGoal?: string;
}

// =============================================================================
// Provider Info (for IPC / Renderer)
// =============================================================================

/**
 * Lightweight provider info sent to renderer via IPC.
 * Does not include methods - just identification and display info.
 */
export interface ProviderInfo {
  /** Provider identifier */
  id: CliType;
  /** Display name for UI */
  displayName: string;
}
