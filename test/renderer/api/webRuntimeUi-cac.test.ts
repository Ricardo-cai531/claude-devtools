import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const tabbedLayoutSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/components/layout/TabbedLayout.tsx'),
  'utf8'
);
const cliSelectorSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/components/common/CliSelector.tsx'),
  'utf8'
);
const sidebarHeaderSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/components/layout/SidebarHeader.tsx'),
  'utf8'
);
const dashboardSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/components/dashboard/DashboardView.tsx'),
  'utf8'
);
const generalSectionSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/components/settings/sections/GeneralSection.tsx'),
  'utf8'
);
const httpClientSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/api/httpClient.ts'),
  'utf8'
);
const apiIndexSource = readFileSync(resolve(process.cwd(), 'src/renderer/api/index.ts'), 'utf8');

describe('browser runtime UI initialization source checks', () => {
  // region CAC web runtime UI initialization
  it('does not force the main browser layout to dark theme classes', () => {
    expect(tabbedLayoutSource).not.toContain('bg-claude-dark-bg text-claude-dark-text');
    expect(tabbedLayoutSource).toContain("backgroundColor: 'var(--color-bg)'");
    expect(tabbedLayoutSource).toContain("color: 'var(--color-text)'");
  });

  it('keeps the CLI selector visible with fallback providers and retryable errors', () => {
    expect(cliSelectorSource).toContain('FALLBACK_PROVIDERS');
    expect(cliSelectorSource).toContain('providersError');
    expect(cliSelectorSource).toContain('Retry loading providers');
    expect(cliSelectorSource).toContain("minWidth: '9.5rem'");
    expect(sidebarHeaderSource).toContain('flex min-w-0 flex-1 items-center');
    expect(sidebarHeaderSource).toContain('className="shrink-0"');
    expect(cliSelectorSource).not.toContain('availableProviders.length <= 1');
  });

  it('shows provider-aware project empty/error states with settings recovery', () => {
    expect(dashboardSource).toContain('repositoryGroupsError');
    expect(dashboardSource).toContain('Configure {providerName} root');
    expect(dashboardSource).toContain("selectedCliType === 'codeagent'");
    expect(dashboardSource).toContain('~/.cac/projects/');
  });

  it('provides inline browser root input instead of relying only on prompt', () => {
    expect(generalSectionSource).toContain('webRootPath');
    expect(generalSectionSource).toContain('Server root path');
    expect(generalSectionSource).toContain('handleApplyWebRootPath');
    expect(httpClientSource).toContain('selectClaudeRootFolder: async (path?: string)');
  });

  it('routes browser dev-server requests to the HTTP API and reports HTML fallback clearly', () => {
    expect(apiIndexSource).toContain('apiBaseUrl');
    expect(apiIndexSource).toContain('apiPort');
    expect(apiIndexSource).toContain("devRendererPorts.has(window.location.port)");
    expect(apiIndexSource).toContain("'http://127.0.0.1:3456'");
    expect(httpClientSource).toContain('HTTP API returned HTML instead of JSON');
    expect(httpClientSource).not.toContain("Unexpected token '<'");
  });
  // endregion CAC
});
