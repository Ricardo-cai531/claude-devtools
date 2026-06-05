import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';

import { registerWebSupportRoutes } from '../../../src/main/http/webSupport-cac';

import type { HttpServices } from '../../../src/main/http';

function createServices() {
  const clear = vi.fn();
  const clearSearchCache = vi.fn();
  const localContext = {
    dataCache: { clear },
    projectScanner: { clearSearchCache },
  };
  const contextRegistry = {
    getActive: vi.fn(() => localContext),
    list: vi.fn(() => [{ id: 'local', type: 'local' }]),
    getActiveContextId: vi.fn(() => 'local'),
    switch: vi.fn(() => ({ current: localContext })),
  };

  return {
    services: { contextRegistry } as unknown as HttpServices,
    clear,
    clearSearchCache,
    contextRegistry,
    localContext,
  };
}

describe('web support HTTP routes', () => {
  // region CAC web access HTTP API parity
  it('clears active provider caches through HTTP', async () => {
    const app = Fastify();
    const { services, clear, clearSearchCache } = createServices();
    registerWebSupportRoutes(app, services, vi.fn());

    try {
      const response = await app.inject({ method: 'POST', url: '/api/clear-provider-caches' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ success: true });
      expect(clear).toHaveBeenCalledOnce();
      expect(clearSearchCache).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it('exposes context list, active context, and context switch routes', async () => {
    const app = Fastify();
    const { services, contextRegistry, localContext } = createServices();
    const rewire = vi.fn();
    registerWebSupportRoutes(app, services, rewire);

    try {
      const listResponse = await app.inject({ method: 'GET', url: '/api/contexts' });
      const activeResponse = await app.inject({ method: 'GET', url: '/api/contexts/active' });
      const switchResponse = await app.inject({
        method: 'POST',
        url: '/api/contexts/switch',
        payload: { contextId: 'local' },
      });

      expect(listResponse.json()).toEqual([{ id: 'local', type: 'local' }]);
      expect(activeResponse.json()).toEqual({ contextId: 'local' });
      expect(switchResponse.json()).toEqual({ contextId: 'local' });
      expect(contextRegistry.switch).toHaveBeenCalledWith('local');
      expect(rewire).toHaveBeenCalledWith(localContext);
    } finally {
      await app.close();
    }
  });
  // endregion CAC
});
