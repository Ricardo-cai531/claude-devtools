/**
 * HTTP route handlers for Project Operations.
 *
 * Routes:
 * - GET /api/projects - List all projects
 * - GET /api/repository-groups - List projects grouped by git repository
 * - GET /api/worktrees/:id/sessions - List sessions for a worktree
 */

import { createLogger } from '@shared/utils/logger';

import { validateProjectId } from '../ipc/guards';

// region CAC provider-aware HTTP cliType selection
import { extractCliType } from './cliTypeHelpers-cac';
// endregion CAC
import type { HttpServices } from './index';
import type { FastifyInstance } from 'fastify';

const logger = createLogger('HTTP:projects');

export function registerProjectRoutes(app: FastifyInstance, services: HttpServices): void {
  // region CAC provider-aware HTTP cliType selection
  app.get('/api/projects', async (request) => {
  // endregion CAC
    try {
      // region CAC provider-aware HTTP cliType selection
      const cliType = extractCliType(request);
      const projects = await services.projectScanner.scan(cliType);
      // endregion CAC
      return projects;
    } catch (error) {
      logger.error('Error in GET /api/projects:', error);
      return [];
    }
  });

  // region CAC provider-aware HTTP cliType selection
  app.get('/api/repository-groups', async (request) => {
  // endregion CAC
    try {
      // region CAC provider-aware HTTP cliType selection
      const cliType = extractCliType(request);
      const groups = await services.projectScanner.scanWithWorktreeGrouping(cliType);
      // endregion CAC
      return groups;
    } catch (error) {
      logger.error('Error in GET /api/repository-groups:', error);
      return [];
    }
  });

  app.get<{ Params: { id: string } }>('/api/worktrees/:id/sessions', async (request) => {
    try {
      const validated = validateProjectId(request.params.id);
      if (!validated.valid) {
        logger.error(`GET /api/worktrees/:id/sessions rejected: ${validated.error ?? 'unknown'}`);
        return [];
      }

      // region CAC provider-aware HTTP cliType selection
      const cliType = extractCliType(request);
      const sessions = await services.projectScanner.listWorktreeSessions(
        validated.value!,
        cliType
      );
      // endregion CAC
      return sessions;
    } catch (error) {
      logger.error(`Error in GET /api/worktrees/${request.params.id}/sessions:`, error);
      return [];
    }
  });
}
