/**
 * CLI Providers - barrel export and initialization.
 *
 * Register all built-in providers with the ProviderRegistry singleton.
 * Import `initProviders()` and call it during main process startup.
 */

import { providerRegistry } from './ProviderRegistry';
import { ClaudeCodeProvider } from './ClaudeCodeProvider';
import { CodeAgentProvider } from './CodeAgentProvider';

export { providerRegistry, ProviderRegistryImpl } from './ProviderRegistry';
export { ClaudeCodeProvider } from './ClaudeCodeProvider';
export { CodeAgentProvider } from './CodeAgentProvider';

/**
 * Initialize and register all built-in CLI providers.
 *
 * Call this once during main process startup.
 * Safe to call multiple times — will throw if providers are already registered.
 */
export function initProviders(): void {
  providerRegistry.register(new ClaudeCodeProvider());
  providerRegistry.register(new CodeAgentProvider());
}
