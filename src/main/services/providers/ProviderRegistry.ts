/**
 * ProviderRegistry - singleton registry for CLI tool providers.
 *
 * Manages all registered CliProvider instances and provides lookup by CliType.
 * Built-in providers (ClaudeCodeProvider, CodeAgentProvider) are registered
 * automatically during application initialization.
 */

import type { CliType, ProviderInfo } from '@shared/types';
import { DEFAULT_CLI_TYPE } from '@shared/types';

import type { CliProvider } from '../../types/cliProvider';

class ProviderRegistryImpl {
  private providers = new Map<CliType, CliProvider>();

  /**
   * Register a CLI provider.
   * @throws if a provider with the same id is already registered
   */
  register(provider: CliProvider): void {
    if (this.providers.has(provider.id)) {
      throw new Error(`Provider '${provider.id}' is already registered`);
    }
    this.providers.set(provider.id, provider);
  }

  /**
   * Get a provider by its CliType identifier.
   * @throws if no provider is registered with the given id
   */
  get(id: CliType): CliProvider {
    const provider = this.providers.get(id);
    if (!provider) {
      throw new Error(
        `No provider registered for '${id}'. Available: ${[...this.providers.keys()].join(', ')}`
      );
    }
    return provider;
  }

  /**
   * Get all registered providers.
   */
  getAll(): CliProvider[] {
    return [...this.providers.values()];
  }

  /**
   * Get the default provider (claude-code).
   */
  getDefault(): CliProvider {
    return this.get(DEFAULT_CLI_TYPE);
  }

  /**
   * Check if a provider is registered for the given CliType.
   */
  has(id: CliType): boolean {
    return this.providers.has(id);
  }

  /**
   * Get lightweight provider info for IPC transmission.
   * Returns only id and displayName (no methods).
   */
  getProviderInfos(): ProviderInfo[] {
    return this.getAll().map((p) => ({
      id: p.id,
      displayName: p.displayName,
    }));
  }
}

/** Singleton instance of ProviderRegistry */
export const providerRegistry = new ProviderRegistryImpl();

/** Re-export the class for testing */
export { ProviderRegistryImpl };
