import { createLogger } from '@shared/utils/logger';

import { providerRegistry } from '../services/providers';

import type { HttpServices } from './index';
import type { ServiceContext } from '../services';
import type { FastifyInstance } from 'fastify';

const logger = createLogger('HTTP:webSupport');

export function registerWebSupportRoutes(
  app: FastifyInstance,
  services: HttpServices,
  onContextRewire: (context: ServiceContext) => void
): void {
  // region CAC web access HTTP API parity
  app.get('/api/providers', async () => providerRegistry.getProviderInfos());

  app.post('/api/clear-provider-caches', async () => {
    try {
      const active = services.contextRegistry.getActive();
      active.dataCache.clear();
      active.projectScanner.clearSearchCache();
      logger.info('Provider caches cleared via HTTP');
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to clear provider caches';
      logger.error('Error clearing provider caches via HTTP:', error);
      return { success: false, error: message };
    }
  });

  app.get('/api/contexts', async () => {
    try {
      return services.contextRegistry.list();
    } catch (error) {
      logger.error('Error in GET /api/contexts:', error);
      return [{ id: 'local', type: 'local' as const }];
    }
  });

  app.get('/api/contexts/active', async () => {
    try {
      return { contextId: services.contextRegistry.getActiveContextId() };
    } catch (error) {
      logger.error('Error in GET /api/contexts/active:', error);
      return { contextId: 'local' };
    }
  });

  app.post<{ Body: { contextId?: string } }>('/api/contexts/switch', async (request) => {
    try {
      const contextId = request.body?.contextId;
      if (!contextId || typeof contextId !== 'string') {
        return { error: 'contextId is required' };
      }

      const { current } = services.contextRegistry.switch(contextId);
      onContextRewire(current);
      return { contextId };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to switch context';
      logger.error('Error in POST /api/contexts/switch:', error);
      return { error: message };
    }
  });
  // endregion CAC
}
