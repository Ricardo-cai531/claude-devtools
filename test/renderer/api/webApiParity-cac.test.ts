import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const httpClientSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/api/httpClient.ts'),
  'utf8'
);
const cliSliceSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/store/slices/cliSlice.ts'),
  'utf8'
);
const webSupportSource = readFileSync(
  resolve(process.cwd(), 'src/main/http/webSupport-cac.ts'),
  'utf8'
);
const httpConfigSource = readFileSync(resolve(process.cwd(), 'src/main/http/config.ts'), 'utf8');
const httpIndexSource = readFileSync(resolve(process.cwd(), 'src/main/http/index.ts'), 'utf8');
const configManagerSource = readFileSync(
  resolve(process.cwd(), 'src/main/services/infrastructure/ConfigManager.ts'),
  'utf8'
);
const codeAgentProviderSource = readFileSync(
  resolve(process.cwd(), 'src/main/services/providers/CodeAgentProvider.ts'),
  'utf8'
);

describe('web API parity source checks', () => {
  // region CAC web access HTTP API parity
  it('has HTTP routes for provider and context endpoints used by HttpAPIClient', () => {
    for (const route of [
      '/api/providers',
      '/api/clear-provider-caches',
      '/api/contexts',
      '/api/contexts/active',
      '/api/contexts/switch',
    ]) {
      expect(httpClientSource).toContain(route);
      expect(webSupportSource).toContain(route);
    }

    expect(httpIndexSource).toContain('registerWebSupportRoutes');
  });

  it('uses the unified api adapter for provider store calls', () => {
    expect(cliSliceSource).toContain("import { api } from '@renderer/api'");
    expect(cliSliceSource).toContain('api.getProviders()');
    expect(cliSliceSource).toContain('api.clearProviderCaches()');
    expect(cliSliceSource).not.toContain('window.electronAPI.getProviders');
    expect(cliSliceSource).not.toContain('window.electronAPI.clearProviderCaches');
  });

  it('has browser-mode root selection fallbacks instead of silent empty results', () => {
    expect(httpClientSource).toContain('/api/config/select-folders');
    expect(httpClientSource).toContain('/api/config/select-claude-root-folder');
    expect(httpClientSource).toContain('/api/config/claude-root-info');
    expect(httpConfigSource).toContain('/api/config/select-folders');
    expect(httpConfigSource).toContain('/api/config/select-claude-root-folder');
    expect(httpConfigSource).toContain('/api/config/validate-claude-root');
    expect(httpConfigSource).toContain('/api/config/claude-root-info');
    expect(httpConfigSource).toContain('Path does not exist or is not a directory');
    expect(httpClientSource).toContain('window.prompt');
    expect(httpClientSource).not.toContain(
      "console.warn('[HttpAPIClient] selectFolders is not available in browser mode')"
    );
    expect(httpClientSource).not.toContain(
      "console.warn('[HttpAPIClient] selectClaudeRootFolder is not available in browser mode')"
    );
  });

  it('persists and applies CodeAgent root overrides for browser configuration', () => {
    expect(configManagerSource).toContain('codeAgentRootPath');
    expect(configManagerSource).toContain('setCodeAgentBasePathOverride');
    expect(codeAgentProviderSource).toContain('codeAgentBasePathOverride');
    expect(httpConfigSource).toContain('codeAgentResolvedPath');
  });
  // endregion CAC
});
