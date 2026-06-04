/**
 * Context Storage - IndexedDB persistence layer for context snapshots.
 *
 * Provides TTL-based storage for workspace state snapshots, enabling
 * instant restoration when switching between local and SSH contexts.
 */

import { del, get, keys, set } from 'idb-keyval';

import type { DetectedError, Project, RepositoryGroup, Session } from '@renderer/types/data';
import type { PaneLayout } from '@renderer/types/panes';
import type { Tab } from '@renderer/types/tabs';
// region CAC provider-scoped context snapshots
import type { CliType } from '@shared/types';
// endregion CAC

// =============================================================================
// Constants
// =============================================================================

const SNAPSHOT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const STORAGE_KEY_PREFIX = 'context-snapshot:';
const SNAPSHOT_VERSION = 2; // Increment when ContextSnapshot structure changes

// =============================================================================
// Types
// =============================================================================

/**
 * Context snapshot - persistable state for instant workspace switching.
 * Excludes transient state (loading flags, errors, search, non-serializable Maps/Sets).
 */
export interface ContextSnapshot {
  // Data state (persistable)
  projects: Project[];
  selectedProjectId: string | null;
  repositoryGroups: RepositoryGroup[];
  selectedRepositoryId: string | null;
  selectedWorktreeId: string | null;
  viewMode: 'flat' | 'grouped';
  sessions: Session[];
  selectedSessionId: string | null;
  sessionsCursor: string | null;
  sessionsHasMore: boolean;
  sessionsTotalCount: number;
  pinnedSessionIds: string[];
  notifications: DetectedError[];
  unreadCount: number;

  // Tab/pane state
  openTabs: Tab[];
  activeTabId: string | null;
  selectedTabIds: string[];
  activeProjectId: string | null;
  paneLayout: PaneLayout;

  // UI state
  sidebarCollapsed: boolean;

  // Metadata
  _metadata: {
    contextId: string;
    cliType: CliType;
    capturedAt: number;
    version: number;
  };
}

/**
 * Stored snapshot - wraps ContextSnapshot with timestamp and version.
 */
interface StoredSnapshot {
  snapshot: ContextSnapshot;
  timestamp: number;
  version: number;
}

// =============================================================================
// Storage Implementation
// =============================================================================

/**
 * Save a context snapshot to IndexedDB.
 */
// region CAC provider-scoped context snapshots
function buildSnapshotKey(contextId: string, cliType: CliType): string {
  return `${STORAGE_KEY_PREFIX}${contextId}:${cliType}`;
}
// endregion CAC

// region CAC provider-scoped context snapshots
async function saveSnapshot(
  contextId: string,
  cliType: CliType,
  snapshot: ContextSnapshot
): Promise<void> {
  try {
    const stored: StoredSnapshot = {
      snapshot,
      timestamp: Date.now(),
      version: SNAPSHOT_VERSION,
    };
    const key = buildSnapshotKey(contextId, cliType);
    await set(key, stored);
  } catch (error) {
    console.error(`[contextStorage] Failed to save snapshot for ${contextId}/${cliType}:`, error);
  }
}
// endregion CAC

/**
 * Load a context snapshot from IndexedDB.
 * Returns null if not found, expired, or invalid.
 */
// region CAC provider-scoped context snapshots
async function loadSnapshot(contextId: string, cliType: CliType): Promise<ContextSnapshot | null> {
  try {
    const key = buildSnapshotKey(contextId, cliType);
    const stored = await get<StoredSnapshot>(key);

    if (!stored) {
      return null;
    }

    // Check TTL
    const age = Date.now() - stored.timestamp;
    if (age > SNAPSHOT_TTL_MS) {
      // Expired - delete and return null
      void deleteSnapshot(contextId, cliType);
      return null;
    }

    // Check version compatibility (simple check for now)
    if (stored.version !== SNAPSHOT_VERSION) {
      console.warn(
        `[contextStorage] Snapshot version mismatch for ${contextId}: expected ${SNAPSHOT_VERSION}, got ${stored.version}`
      );
      void deleteSnapshot(contextId, cliType);
      return null;
    }

    if (
      stored.snapshot._metadata.contextId !== contextId ||
      stored.snapshot._metadata.cliType !== cliType
    ) {
      console.warn(`[contextStorage] Snapshot provider mismatch for ${contextId}/${cliType}`);
      void deleteSnapshot(contextId, cliType);
      return null;
    }

    return stored.snapshot;
  } catch (error) {
    console.error(`[contextStorage] Failed to load snapshot for ${contextId}/${cliType}:`, error);
    return null;
  }
}
// endregion CAC

/**
 * Delete a context snapshot from IndexedDB.
 */
// region CAC provider-scoped context snapshots
async function deleteSnapshot(contextId: string, cliType: CliType): Promise<void> {
  try {
    const key = buildSnapshotKey(contextId, cliType);
    await del(key);
  } catch (error) {
    console.error(`[contextStorage] Failed to delete snapshot for ${contextId}/${cliType}:`, error);
  }
}
// endregion CAC

/**
 * Clean up expired snapshots.
 * Iterates all context snapshots and deletes expired ones.
 */
async function cleanupExpired(): Promise<void> {
  try {
    const allKeys = await keys();
    const snapshotKeys = allKeys.filter(
      (k): k is IDBValidKey & string => typeof k === 'string' && k.startsWith(STORAGE_KEY_PREFIX)
    );

    const now = Date.now();

    for (const key of snapshotKeys) {
      try {
        const stored = await get<StoredSnapshot>(key);
        if (stored) {
          const age = now - stored.timestamp;
          if (age > SNAPSHOT_TTL_MS) {
            await del(key);
          }
        }
      } catch (error) {
        // Skip individual key errors
        console.error(`[contextStorage] Failed to check/delete key ${String(key)}:`, error);
      }
    }
  } catch (error) {
    console.error('[contextStorage] Failed to cleanup expired snapshots:', error);
  }
}

/**
 * Check if IndexedDB is available.
 * Returns true if storage is accessible, false otherwise.
 */
async function isAvailable(): Promise<boolean> {
  try {
    const testKey = '__idb_test__';
    await set(testKey, true);
    await del(testKey);
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Exports
// =============================================================================

export const contextStorage = {
  saveSnapshot,
  loadSnapshot,
  deleteSnapshot,
  cleanupExpired,
  isAvailable,
  // region CAC provider-scoped context snapshots
  buildSnapshotKey,
  // endregion CAC
};
