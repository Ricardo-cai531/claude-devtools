/**
 * SubagentLocator - Locates and manages subagent files.
 *
 * Responsibilities:
 * - Check if sessions have subagent files
 * - List subagent files for a session
 * - Handle both NEW and OLD subagent directory structures:
 *   - NEW: {projectId}/{sessionId}/subagents/agent-{agentId}.jsonl
 *   - OLD: {projectId}/agent-{agentId}.jsonl (legacy, still supported)
 * - Determine subagent ownership for OLD structure
 * - Support CodeAgent's recursive subagents/ subdirectories and remote-agents/ directory
 */

import { LocalFileSystemProvider } from '@main/services/infrastructure/LocalFileSystemProvider';
import { buildSubagentsPath, extractBaseDir } from '@main/utils/pathDecoder';
import type { CliType } from '@shared/types';
import { DEFAULT_CLI_TYPE } from '@shared/types';
import { createLogger } from '@shared/utils/logger';
import * as path from 'path';

import { providerRegistry } from '../providers';

import type { FileSystemProvider } from '@main/services/infrastructure/FileSystemProvider';

const logger = createLogger('Discovery:SubagentLocator');

/**
 * SubagentLocator provides methods for locating subagent files.
 */
export class SubagentLocator {
  private readonly projectsDir: string;
  private readonly cliType: CliType;
  private readonly fsProvider: FileSystemProvider;

  constructor(projectsDir: string, fsProvider?: FileSystemProvider, cliType?: CliType) {
    this.projectsDir = projectsDir;
    this.cliType = cliType ?? DEFAULT_CLI_TYPE;
    this.fsProvider = fsProvider ?? new LocalFileSystemProvider();
  }

  /**
   * Checks if a session has subagent files (async).
   * Uses the FileSystemProvider for filesystem access.
   *
   * @param projectId - The project ID
   * @param sessionId - The session ID
   * @returns Promise resolving to true if subagents exist
   */
  async hasSubagents(
    projectId: string,
    sessionId: string,
    // region CAC provider-scoped project roots
    projectsDirOverride?: string
    // endregion CAC
  ): Promise<boolean> {
    // Check NEW structure: {projectId}/{sessionId}/subagents/
    // region CAC provider-scoped project roots
    const newSubagentsPath = buildSubagentsPath(
      projectsDirOverride ?? this.projectsDir,
      projectId,
      sessionId
    );
    // endregion CAC
    if (await this.fsProvider.exists(newSubagentsPath)) {
      try {
        const entries = await this.fsProvider.readdir(newSubagentsPath);
        const subagentFiles = entries.filter(
          (entry) => entry.name.startsWith('agent-') && entry.name.endsWith('.jsonl')
        );

        // Check if at least one subagent file has content (not empty)
        for (const entry of subagentFiles) {
          const filePath = path.join(newSubagentsPath, entry.name);
          try {
            const stats = await this.fsProvider.stat(filePath);
            // File must have size > 0 and contain at least one line
            if (stats.size > 0) {
              const content = await this.fsProvider.readFile(filePath);
              if (content.trim().length > 0) {
                return true;
              }
            }
          } catch (error) {
            // Skip this file if we can't read it - log for debugging
            logger.debug(`SubagentLocator: Could not read file ${filePath}:`, error);
            continue;
          }
        }
      } catch {
        // Ignore errors
      }
    }

    return false;
  }

  /**
   * Lists all subagent files for a session from both NEW and OLD structures.
   * Returns NEW structure files first, then OLD structure files.
   *
   * For CodeAgent, also scans:
   * - Recursive subagents/ subdirectories
   * - remote-agents/ directory
   * - .meta.json sidecar files
   *
   * @param projectId - The project ID
   * @param sessionId - The session ID
   * @param projectsDirOverride - Optional override for the projects directory
   * @returns Promise resolving to array of file paths
   */
  async listSubagentFiles(
    projectId: string,
    sessionId: string,
    // region CAC provider-scoped project roots
    projectsDirOverride?: string
    // endregion CAC
  ): Promise<string[]> {
    // region CAC provider-scoped project roots
    const effectiveProjectsDir = projectsDirOverride ?? this.projectsDir;
    // endregion CAC
    const allFiles: string[] = [];

    try {
      // Scan NEW structure: {projectId}/{sessionId}/subagents/agent-*.jsonl
      // region CAC provider-scoped project roots
      const newSubagentsPath = buildSubagentsPath(effectiveProjectsDir, projectId, sessionId);
      // endregion CAC
      if (await this.fsProvider.exists(newSubagentsPath)) {
        // CodeAgent: recursively scan subagents/ subdirectories
        if (this.cliType === 'codeagent') {
          const codeAgentFiles = await this.scanCodeAgentSubagentsDir(newSubagentsPath);
          allFiles.push(...codeAgentFiles);
        } else {
          // Claude Code: flat subagents/ directory
          const entries = await this.fsProvider.readdir(newSubagentsPath);
          const newFiles = entries
            .filter(
              (entry) =>
                entry.isFile() && entry.name.startsWith('agent-') && entry.name.endsWith('.jsonl')
            )
            .map((entry) => path.join(newSubagentsPath, entry.name));
          allFiles.push(...newFiles);
        }
      }
    } catch (error) {
      logger.error(`Error scanning NEW subagent structure for session ${sessionId}:`, error);
    }

    // CodeAgent: scan remote-agents/ directory
    if (this.cliType === 'codeagent') {
      try {
        // region CAC provider-scoped project roots
        const remoteAgentsPath = this.getRemoteAgentsPath(
          projectId,
          sessionId,
          effectiveProjectsDir
        );
        // endregion CAC
        if (await this.fsProvider.exists(remoteAgentsPath)) {
          const entries = await this.fsProvider.readdir(remoteAgentsPath);
          const remoteFiles = entries
            .filter((entry) => entry.isFile() && entry.name.endsWith('.jsonl'))
            .map((entry) => path.join(remoteAgentsPath, entry.name));
          allFiles.push(...remoteFiles);
        }
      } catch (error) {
        logger.error(`Error scanning remote-agents for session ${sessionId}:`, error);
      }
    }

    try {
      // Scan OLD structure: {projectId}/agent-*.jsonl
      // Must filter by sessionId since all sessions share the same project root
      // region CAC provider-scoped project roots
      const oldFiles = await this.getProjectRootSubagentFiles(
        projectId,
        sessionId,
        effectiveProjectsDir
      );
      // endregion CAC
      allFiles.push(...oldFiles);
    } catch (error) {
      logger.error(`Error scanning OLD subagent structure for project ${projectId}:`, error);
    }

    return allFiles;
  }

  /**
   * Recursively scan CodeAgent's subagents/ directory structure.
   * CodeAgent uses nested subdirectories for nested subagents.
   */
  private async scanCodeAgentSubagentsDir(dirPath: string): Promise<string[]> {
    const files: string[] = [];

    try {
      const entries = await this.fsProvider.readdir(dirPath);

      for (const entry of entries) {
        const entryPath = path.join(dirPath, entry.name);

        if (entry.isFile() && entry.name.endsWith('.jsonl')) {
          files.push(entryPath);
        } else if (entry.isDirectory()) {
          // Recursively scan subdirectories
          const subFiles = await this.scanCodeAgentSubagentsDir(entryPath);
          files.push(...subFiles);
        }
      }
    } catch (error) {
      logger.debug(`Error scanning CodeAgent subagents dir ${dirPath}:`, error);
    }

    return files;
  }

  /**
   * Gets subagent files from project root (OLD structure).
   * Scans {projectId}/agent-*.jsonl files and filters by sessionId.
   *
   * In the OLD structure, all subagent files are in the project root,
   * so we must read each file's first line to check if it belongs to the session.
   *
   * @param projectId - The project ID
   * @param sessionId - The session ID
   * @returns Promise resolving to array of file paths
   */
  async getProjectRootSubagentFiles(
    projectId: string,
    sessionId: string,
    // region CAC provider-scoped project roots
    projectsDirOverride?: string
    // endregion CAC
  ): Promise<string[]> {
    try {
      // region CAC provider-scoped project roots
      const projectPath = path.join(
        projectsDirOverride ?? this.projectsDir,
        extractBaseDir(projectId)
      );
      // endregion CAC

      if (!(await this.fsProvider.exists(projectPath))) {
        return [];
      }

      const entries = await this.fsProvider.readdir(projectPath);
      const agentFiles = entries
        .filter((entry) => entry.name.startsWith('agent-') && entry.name.endsWith('.jsonl'))
        .map((entry) => path.join(projectPath, entry.name));

      // Filter files by checking if their sessionId matches
      const matchingFiles: string[] = [];
      for (const filePath of agentFiles) {
        if (await this.subagentBelongsToSession(filePath, sessionId)) {
          matchingFiles.push(filePath);
        }
      }

      return matchingFiles;
    } catch (error) {
      logger.error(`Error reading project root for subagent files:`, error);
      return [];
    }
  }

  /**
   * Checks if a subagent file belongs to a specific session by reading its first line.
   * Subagent files have a sessionId field that points to the parent session.
   *
   * @param filePath - Path to the subagent file
   * @param sessionId - The session ID to check
   * @returns Promise resolving to true if the subagent belongs to the session
   */
  async subagentBelongsToSession(filePath: string, sessionId: string): Promise<boolean> {
    try {
      // Read just the first line to check sessionId
      const content = await this.fsProvider.readFile(filePath);
      const firstNewline = content.indexOf('\n');
      const firstLine = firstNewline > 0 ? content.slice(0, firstNewline) : content;

      if (!firstLine.trim()) {
        return false;
      }

      const entry = JSON.parse(firstLine) as { sessionId?: string };
      return entry.sessionId === sessionId;
    } catch (error) {
      // If we can't read or parse the file, don't include it - log for debugging
      logger.debug(`SubagentLocator: Could not parse file ${filePath}:`, error);
      return false;
    }
  }

  /**
   * Gets the path to the subagents directory.
   *
   * @param projectId - The project ID
   * @param sessionId - The session ID
   * @returns Path to the subagents directory
   */
  // region CAC provider-scoped project roots
  getSubagentsPath(projectId: string, sessionId: string, projectsDirOverride?: string): string {
    return buildSubagentsPath(projectsDirOverride ?? this.projectsDir, projectId, sessionId);
  }
  // endregion CAC

  /**
   * Gets the path to the remote-agents directory (CodeAgent only).
   *
   * @param projectId - The project ID
   * @param sessionId - The session ID
   * @param projectsDirOverride - Optional override for the projects directory
   * @returns Path to the remote-agents directory
   */
  // region CAC provider-scoped project roots
  getRemoteAgentsPath(projectId: string, sessionId: string, projectsDirOverride?: string): string {
    const baseDir = extractBaseDir(projectId);
    return path.join(projectsDirOverride ?? this.projectsDir, baseDir, sessionId, 'remote-agents');
  }
  // endregion CAC
}
