/**
 * HTTP route handlers for App Configuration.
 *
 * Routes:
 * - GET /api/config - Get full config
 * - POST /api/config/update - Update config section
 * - POST /api/config/ignore-regex - Add ignore pattern
 * - DELETE /api/config/ignore-regex - Remove ignore pattern
 * - POST /api/config/ignore-repository - Add ignored repository
 * - DELETE /api/config/ignore-repository - Remove ignored repository
 * - POST /api/config/snooze - Set snooze
 * - POST /api/config/clear-snooze - Clear snooze
 * - POST /api/config/triggers - Add trigger
 * - PUT /api/config/triggers/:triggerId - Update trigger
 * - DELETE /api/config/triggers/:triggerId - Remove trigger
 * - GET /api/config/triggers - Get all triggers
 * - POST /api/config/triggers/:triggerId/test - Test trigger
 * - POST /api/config/pin-session - Pin session
 * - POST /api/config/unpin-session - Unpin session
 * - POST /api/config/select-folders - No-op in browser
 * - POST /api/config/open-in-editor - No-op in browser
 */

import { getErrorMessage } from '@shared/utils/errorHandling';
import { createLogger } from '@shared/utils/logger';
// region CAC web folder configuration
import * as fs from 'fs';
import * as path from 'path';
// endregion CAC

import { validateConfigUpdatePayload } from '../ipc/configValidation';
import { validateTriggerId } from '../ipc/guards';
import {
  ConfigManager,
  type FavoriteSessionEntry,
  type FavoriteSessionInput,
  type NotificationTrigger,
  type TriggerContentType,
  type TriggerMatchField,
  type TriggerMode,
  type TriggerTokenType,
} from '../services';
// region CAC web folder configuration
import { getAutoDetectedCodeAgentBasePath } from '../services/providers/CodeAgentProvider';
import { getAutoDetectedClaudeBasePath, getClaudeBasePath } from '../utils/pathDecoder';
// endregion CAC

import type { TriggerColor } from '@shared/constants/triggerColors';
// region CAC web folder configuration
import type { ClaudeRootFolderSelection, ClaudeRootInfo } from '@shared/types/api';
// endregion CAC
import type { FastifyInstance } from 'fastify';

const logger = createLogger('HTTP:config');
// region CAC web folder configuration
const configManager = ConfigManager.getInstance();
// endregion CAC

interface ConfigResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

// region CAC favorite sessions
function validateFavoriteSessionInput(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object') {
    return 'Favorite session entry is required';
  }
  const candidate = entry as Partial<FavoriteSessionInput>;
  if (!candidate.projectId || typeof candidate.projectId !== 'string') {
    return 'Project ID is required and must be a string';
  }
  if (!candidate.sessionId || typeof candidate.sessionId !== 'string') {
    return 'Session ID is required and must be a string';
  }
  if (
    candidate.cliType !== 'claude-code' &&
    candidate.cliType !== 'codeagent' &&
    candidate.cliType !== 'opencode'
  ) {
    return 'CLI provider is required and must be valid';
  }
  return null;
}
// endregion CAC

// region CAC web folder configuration
function normalizePathInput(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const normalized = path.normalize(trimmed);
  if (!path.isAbsolute(normalized)) return null;
  return path.resolve(normalized);
}

function inspectClaudeRootPath(input: unknown): ConfigResult<ClaudeRootFolderSelection> {
  const selectedPath = normalizePathInput(input);
  if (!selectedPath) {
    return { success: false, error: 'Path must be an absolute directory path' };
  }

  if (!fs.existsSync(selectedPath)) {
    return { success: false, error: 'Path does not exist' };
  }

  const stats = fs.statSync(selectedPath);
  if (!stats.isDirectory()) {
    return { success: false, error: 'Path is not a directory' };
  }

  return {
    success: true,
    data: {
      path: selectedPath,
      isClaudeDirName: path.basename(selectedPath) === '.claude',
      hasProjectsDir:
        fs.existsSync(path.join(selectedPath, 'projects')) &&
        fs.statSync(path.join(selectedPath, 'projects')).isDirectory(),
    },
  };
}

function getClaudeRootInfo(): ClaudeRootInfo {
  const config = configManager.getConfig();
  return {
    defaultPath: getAutoDetectedClaudeBasePath(),
    resolvedPath: getClaudeBasePath(),
    customPath: config.general.claudeRootPath,
    codeAgentDefaultPath: getAutoDetectedCodeAgentBasePath(),
    codeAgentResolvedPath: getClaudeBasePath('codeagent'),
    codeAgentCustomPath: config.general.codeAgentRootPath,
  };
}
// endregion CAC

export function registerConfigRoutes(app: FastifyInstance): void {
  // Get full config
  app.get('/api/config', async () => {
    try {
      const config = configManager.getConfig();
      return { success: true, data: config };
    } catch (error) {
      logger.error('Error in GET /api/config:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Update config section
  app.post<{ Body: { section: unknown; data: unknown } }>('/api/config/update', async (request) => {
    try {
      const { section, data } = request.body;
      const validation = validateConfigUpdatePayload(section, data);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      configManager.updateConfig(validation.section, validation.data);
      const updatedConfig = configManager.getConfig();
      return { success: true, data: updatedConfig };
    } catch (error) {
      logger.error('Error in POST /api/config/update:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Add ignore regex
  app.post<{ Body: { pattern: string } }>('/api/config/ignore-regex', async (request) => {
    try {
      const { pattern } = request.body;
      if (!pattern || typeof pattern !== 'string') {
        return { success: false, error: 'Pattern is required and must be a string' };
      }

      try {
        new RegExp(pattern);
      } catch {
        return { success: false, error: 'Invalid regex pattern' };
      }

      configManager.addIgnoreRegex(pattern);
      return { success: true };
    } catch (error) {
      logger.error('Error in POST /api/config/ignore-regex:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Remove ignore regex
  app.delete<{ Body: { pattern: string } }>('/api/config/ignore-regex', async (request) => {
    try {
      const { pattern } = request.body;
      if (!pattern || typeof pattern !== 'string') {
        return { success: false, error: 'Pattern is required and must be a string' };
      }

      configManager.removeIgnoreRegex(pattern);
      return { success: true };
    } catch (error) {
      logger.error('Error in DELETE /api/config/ignore-regex:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Add ignore repository
  app.post<{ Body: { repositoryId: string } }>('/api/config/ignore-repository', async (request) => {
    try {
      const { repositoryId } = request.body;
      if (!repositoryId || typeof repositoryId !== 'string') {
        return { success: false, error: 'Repository ID is required and must be a string' };
      }

      configManager.addIgnoreRepository(repositoryId);
      return { success: true };
    } catch (error) {
      logger.error('Error in POST /api/config/ignore-repository:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Remove ignore repository
  app.delete<{ Body: { repositoryId: string } }>(
    '/api/config/ignore-repository',
    async (request) => {
      try {
        const { repositoryId } = request.body;
        if (!repositoryId || typeof repositoryId !== 'string') {
          return { success: false, error: 'Repository ID is required and must be a string' };
        }

        configManager.removeIgnoreRepository(repositoryId);
        return { success: true };
      } catch (error) {
        logger.error('Error in DELETE /api/config/ignore-repository:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // Set snooze
  app.post<{ Body: { minutes: number } }>('/api/config/snooze', async (request) => {
    try {
      const { minutes } = request.body;
      if (typeof minutes !== 'number' || minutes <= 0 || minutes > 24 * 60) {
        return { success: false, error: 'Minutes must be a positive number' };
      }

      configManager.setSnooze(minutes);
      return { success: true };
    } catch (error) {
      logger.error('Error in POST /api/config/snooze:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Clear snooze
  app.post('/api/config/clear-snooze', async () => {
    try {
      configManager.clearSnooze();
      return { success: true };
    } catch (error) {
      logger.error('Error in POST /api/config/clear-snooze:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  // Add trigger
  app.post<{
    Body: {
      id: string;
      name: string;
      enabled: boolean;
      contentType: string;
      mode?: TriggerMode;
      requireError?: boolean;
      toolName?: string;
      matchField?: string;
      matchPattern?: string;
      ignorePatterns?: string[];
      tokenThreshold?: number;
      tokenType?: TriggerTokenType;
      repositoryIds?: string[];
      color?: string;
    };
  }>('/api/config/triggers', async (request) => {
    try {
      const trigger = request.body;
      if (!trigger.id || !trigger.name || !trigger.contentType) {
        return { success: false, error: 'Trigger must have id, name, and contentType' };
      }

      configManager.addTrigger({
        id: trigger.id,
        name: trigger.name,
        enabled: trigger.enabled,
        contentType: trigger.contentType as TriggerContentType,
        mode: trigger.mode ?? (trigger.requireError ? 'error_status' : 'content_match'),
        requireError: trigger.requireError,
        toolName: trigger.toolName,
        matchField: trigger.matchField as TriggerMatchField | undefined,
        matchPattern: trigger.matchPattern,
        ignorePatterns: trigger.ignorePatterns,
        tokenThreshold: trigger.tokenThreshold,
        tokenType: trigger.tokenType,
        repositoryIds: trigger.repositoryIds,
        color: trigger.color as TriggerColor | undefined,
        isBuiltin: false,
      });

      return { success: true };
    } catch (error) {
      logger.error('Error in POST /api/config/triggers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add trigger',
      };
    }
  });

  // Update trigger
  app.put<{
    Params: { triggerId: string };
    Body: Partial<{
      name: string;
      enabled: boolean;
      contentType: string;
      requireError: boolean;
      toolName: string;
      matchField: string;
      matchPattern: string;
      ignorePatterns: string[];
      mode: TriggerMode;
      tokenThreshold: number;
      tokenType: TriggerTokenType;
      repositoryIds: string[];
      color: string;
    }>;
  }>('/api/config/triggers/:triggerId', async (request) => {
    try {
      const validated = validateTriggerId(request.params.triggerId);
      if (!validated.valid) {
        return { success: false, error: validated.error ?? 'Trigger ID is required' };
      }

      configManager.updateTrigger(validated.value!, request.body as Partial<NotificationTrigger>);
      return { success: true };
    } catch (error) {
      logger.error('Error in PUT /api/config/triggers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update trigger',
      };
    }
  });

  // Remove trigger
  app.delete<{ Params: { triggerId: string } }>(
    '/api/config/triggers/:triggerId',
    async (request) => {
      try {
        const validated = validateTriggerId(request.params.triggerId);
        if (!validated.valid) {
          return { success: false, error: validated.error ?? 'Trigger ID is required' };
        }

        configManager.removeTrigger(validated.value!);
        return { success: true };
      } catch (error) {
        logger.error('Error in DELETE /api/config/triggers:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to remove trigger',
        };
      }
    }
  );

  // Get triggers
  app.get('/api/config/triggers', async () => {
    try {
      const triggers = configManager.getTriggers();
      return { success: true, data: triggers };
    } catch (error) {
      logger.error('Error in GET /api/config/triggers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get triggers',
      };
    }
  });

  // Test trigger
  app.post<{ Params: { triggerId: string }; Body: NotificationTrigger }>(
    '/api/config/triggers/:triggerId/test',
    async (request) => {
      try {
        const { errorDetector } = await import('../services');
        const result = await errorDetector.testTrigger(request.body, 50);

        const errors = result.errors.map((error) => ({
          id: error.id,
          sessionId: error.sessionId,
          projectId: error.projectId,
          message: error.message,
          timestamp: error.timestamp,
          source: error.source,
          toolUseId: error.toolUseId,
          subagentId: error.subagentId,
          lineNumber: error.lineNumber,
          context: { projectName: error.context.projectName },
        }));

        return {
          success: true,
          data: { totalCount: result.totalCount, errors, truncated: result.truncated },
        };
      } catch (error) {
        logger.error('Error in POST /api/config/triggers/test:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to test trigger',
        };
      }
    }
  );

  // Pin session
  app.post<{ Body: { projectId: string; sessionId: string } }>(
    '/api/config/pin-session',
    async (request) => {
      try {
        const { projectId, sessionId } = request.body;
        if (!projectId || typeof projectId !== 'string') {
          return { success: false, error: 'Project ID is required and must be a string' };
        }
        if (!sessionId || typeof sessionId !== 'string') {
          return { success: false, error: 'Session ID is required and must be a string' };
        }

        configManager.pinSession(projectId, sessionId);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/pin-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // Unpin session
  app.post<{ Body: { projectId: string; sessionId: string } }>(
    '/api/config/unpin-session',
    async (request) => {
      try {
        const { projectId, sessionId } = request.body;
        if (!projectId || typeof projectId !== 'string') {
          return { success: false, error: 'Project ID is required and must be a string' };
        }
        if (!sessionId || typeof sessionId !== 'string') {
          return { success: false, error: 'Session ID is required and must be a string' };
        }

        configManager.unpinSession(projectId, sessionId);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/unpin-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // region CAC favorite sessions
  app.get('/api/config/favorite-sessions', async (): Promise<ConfigResult<FavoriteSessionEntry[]>> => {
    try {
      return { success: true, data: configManager.getFavoriteSessions() };
    } catch (error) {
      logger.error('Error in GET /api/config/favorite-sessions:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  app.post<{ Body: FavoriteSessionInput }>(
    '/api/config/favorite-session',
    async (request): Promise<ConfigResult<FavoriteSessionEntry>> => {
      try {
        const validation = validateFavoriteSessionInput(request.body);
        if (validation) return { success: false, error: validation };

        return { success: true, data: configManager.favoriteSession(request.body) };
      } catch (error) {
        logger.error('Error in POST /api/config/favorite-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  app.post<{ Body: FavoriteSessionInput }>(
    '/api/config/unfavorite-session',
    async (request): Promise<ConfigResult> => {
      try {
        const validation = validateFavoriteSessionInput(request.body);
        if (validation) return { success: false, error: validation };

        configManager.unfavoriteSession(request.body);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/unfavorite-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  app.post<{ Body: FavoriteSessionInput }>(
    '/api/config/update-favorite-session',
    async (request): Promise<ConfigResult<FavoriteSessionEntry>> => {
      try {
        const validation = validateFavoriteSessionInput(request.body);
        if (validation) return { success: false, error: validation };

        return { success: true, data: configManager.updateFavoriteSession(request.body) };
      } catch (error) {
        logger.error('Error in POST /api/config/update-favorite-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );
  // endregion CAC

  // Hide session
  app.post<{ Body: { projectId: string; sessionId: string } }>(
    '/api/config/hide-session',
    async (request) => {
      try {
        const { projectId, sessionId } = request.body;
        if (!projectId || typeof projectId !== 'string') {
          return { success: false, error: 'Project ID is required and must be a string' };
        }
        if (!sessionId || typeof sessionId !== 'string') {
          return { success: false, error: 'Session ID is required and must be a string' };
        }

        configManager.hideSession(projectId, sessionId);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/hide-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // Unhide session
  app.post<{ Body: { projectId: string; sessionId: string } }>(
    '/api/config/unhide-session',
    async (request) => {
      try {
        const { projectId, sessionId } = request.body;
        if (!projectId || typeof projectId !== 'string') {
          return { success: false, error: 'Project ID is required and must be a string' };
        }
        if (!sessionId || typeof sessionId !== 'string') {
          return { success: false, error: 'Session ID is required and must be a string' };
        }

        configManager.unhideSession(projectId, sessionId);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/unhide-session:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // Bulk hide sessions
  app.post<{ Body: { projectId: string; sessionIds: string[] } }>(
    '/api/config/hide-sessions',
    async (request) => {
      try {
        const { projectId, sessionIds } = request.body;
        if (!projectId || typeof projectId !== 'string') {
          return { success: false, error: 'Project ID is required and must be a string' };
        }
        if (!Array.isArray(sessionIds) || sessionIds.some((id) => typeof id !== 'string')) {
          return { success: false, error: 'Session IDs must be an array of strings' };
        }

        configManager.hideSessions(projectId, sessionIds);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/hide-sessions:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // Bulk unhide sessions
  app.post<{ Body: { projectId: string; sessionIds: string[] } }>(
    '/api/config/unhide-sessions',
    async (request) => {
      try {
        const { projectId, sessionIds } = request.body;
        if (!projectId || typeof projectId !== 'string') {
          return { success: false, error: 'Project ID is required and must be a string' };
        }
        if (!Array.isArray(sessionIds) || sessionIds.some((id) => typeof id !== 'string')) {
          return { success: false, error: 'Session IDs must be an array of strings' };
        }

        configManager.unhideSessions(projectId, sessionIds);
        return { success: true };
      } catch (error) {
        logger.error('Error in POST /api/config/unhide-sessions:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  // region CAC web folder configuration
  app.get('/api/config/claude-root-info', async (): Promise<ConfigResult<ClaudeRootInfo>> => {
    try {
      return { success: true, data: getClaudeRootInfo() };
    } catch (error) {
      logger.error('Error in GET /api/config/claude-root-info:', error);
      return { success: false, error: getErrorMessage(error) };
    }
  });

  app.post<{ Body: { path?: string } }>(
    '/api/config/validate-claude-root',
    async (request): Promise<ConfigResult<ClaudeRootFolderSelection>> => {
      try {
        return inspectClaudeRootPath(request.body?.path);
      } catch (error) {
        logger.error('Error in POST /api/config/validate-claude-root:', error);
        return { success: false, error: getErrorMessage(error) };
      }
    }
  );

  app.post<{ Body?: { path?: string } }>(
    '/api/config/select-claude-root-folder',
    async (request): Promise<ConfigResult<ClaudeRootFolderSelection | null>> => {
      if (!request.body?.path) {
        return { success: false, error: 'Browser mode requires a path value' };
      }
      return inspectClaudeRootPath(request.body.path);
    }
  );

  app.post<{ Body?: { path?: string } }>(
    '/api/config/select-folders',
    async (request): Promise<ConfigResult<string[]>> => {
      const selectedPath = normalizePathInput(request.body?.path);
      if (!selectedPath) {
        return { success: false, error: 'Browser mode requires an absolute path value' };
      }
      if (!fs.existsSync(selectedPath) || !fs.statSync(selectedPath).isDirectory()) {
        return { success: false, error: 'Path does not exist or is not a directory' };
      }
      return { success: true, data: [selectedPath] };
    }
  );

  app.get('/api/config/wsl-claude-roots', async (): Promise<ConfigResult<[]>> => {
    return { success: true, data: [] };
  });
  // endregion CAC

  // Open in editor - unsupported in browser mode
  app.post('/api/config/open-in-editor', async (): Promise<ConfigResult> => {
    return { success: false, error: 'Opening the config file is not available in browser mode' };
  });
}
