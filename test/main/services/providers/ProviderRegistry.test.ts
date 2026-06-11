/**
 * Unit tests for ProviderRegistry.
 *
 * Tests: register, get, getAll, getDefault, has, getProviderInfos,
 * duplicate registration error, unregistered provider error.
 */

import { describe, expect, it } from 'vitest';

import {
  ProviderRegistryImpl,
  providerRegistry,
} from '../../../../src/main/services/providers/ProviderRegistry';
import { ClaudeCodeProvider } from '../../../../src/main/services/providers/ClaudeCodeProvider';
import { CodeAgentProvider } from '../../../../src/main/services/providers/CodeAgentProvider';
// region CAC OpenCode provider assertions
import { OpenCodeProvider } from '../../../../src/main/services/providers/OpenCodeProvider-cac';
// endregion CAC
import type { CliProvider } from '../../../../src/main/types/cliProvider';
import type { CliType } from '../../../../src/shared/types';

// =============================================================================
// Test Helpers
// =============================================================================

/** Create a minimal mock provider for testing */
function createMockProvider(id: CliType, displayName: string): CliProvider {
  return {
    id,
    displayName,
    getBasePath: () => `/mock/${id}`,
    getProjectsBasePath: () => `/mock/${id}/projects`,
    getTodosBasePath: () => `/mock/${id}/todos`,
    getMessageTags: () => ({
      localCommandStdout: '<local-command-stdout>',
      localCommandStderr: '<local-command-stderr>',
      localCommandCaveat: '<local-command-caveat>',
      systemReminder: '<system-reminder>',
    }),
    getEntryTypeMapping: () => ({
      conversationalTypes: new Set(['user', 'assistant', 'system']),
      metadataTypes: new Set(['summary']),
      compactionTypes: new Set(['summary']),
      typeMapping: { user: 'user', assistant: 'assistant', system: 'system' },
    }),
    getCompactionEntryTypes: () => new Set(['summary']),
  };
}

// =============================================================================
// Tests
// =============================================================================

describe('ProviderRegistry', () => {
  describe('singleton instance (providerRegistry)', () => {
    it('should have claude-code provider registered (from setup.ts)', () => {
      expect(providerRegistry.has('claude-code')).toBe(true);
    });

    it('should have codeagent provider registered (from setup.ts)', () => {
      expect(providerRegistry.has('codeagent')).toBe(true);
    });

    // region CAC OpenCode provider registry coverage
    it('should have opencode provider registered (from setup.ts)', () => {
      expect(providerRegistry.has('opencode')).toBe(true);
    });
    // endregion CAC

    it('should return claude-code as default', () => {
      const defaultProvider = providerRegistry.getDefault();
      expect(defaultProvider.id).toBe('claude-code');
    });

    it('should return all built-in providers from getAll', () => {
      const all = providerRegistry.getAll();
      expect(all).toHaveLength(3);
      const ids = all.map((p) => p.id);
      expect(ids).toContain('claude-code');
      expect(ids).toContain('codeagent');
      // region CAC OpenCode provider registry coverage
      expect(ids).toContain('opencode');
      // endregion CAC
    });

    it('should return provider infos for IPC', () => {
      const infos = providerRegistry.getProviderInfos();
      expect(infos).toHaveLength(3);
      expect(infos[0]).toHaveProperty('id');
      expect(infos[0]).toHaveProperty('displayName');
      // Should NOT have methods
      expect(infos[0]).not.toHaveProperty('getBasePath');
    });
  });

  describe('fresh instance (ProviderRegistryImpl)', () => {
    it('should start empty', () => {
      const registry = new ProviderRegistryImpl();
      expect(registry.getAll()).toHaveLength(0);
    });

    it('should register a provider', () => {
      const registry = new ProviderRegistryImpl();
      const provider = createMockProvider('claude-code', 'Claude Code');
      registry.register(provider);
      expect(registry.has('claude-code')).toBe(true);
      expect(registry.getAll()).toHaveLength(1);
    });

    it('should register multiple providers', () => {
      const registry = new ProviderRegistryImpl();
      registry.register(createMockProvider('claude-code', 'Claude Code'));
      registry.register(createMockProvider('codeagent', 'CodeAgent'));
      // region CAC OpenCode provider registry coverage
      registry.register(createMockProvider('opencode', 'OpenCode'));
      // endregion CAC
      expect(registry.getAll()).toHaveLength(3);
    });

    it('should throw on duplicate registration', () => {
      const registry = new ProviderRegistryImpl();
      registry.register(createMockProvider('claude-code', 'Claude Code'));
      expect(() =>
        registry.register(createMockProvider('claude-code', 'Claude Code Duplicate'))
      ).toThrow(/already registered/);
    });

    it('should get a registered provider by id', () => {
      const registry = new ProviderRegistryImpl();
      const provider = createMockProvider('codeagent', 'CodeAgent');
      registry.register(provider);
      expect(registry.get('codeagent')).toBe(provider);
    });

    it('should throw when getting unregistered provider', () => {
      const registry = new ProviderRegistryImpl();
      expect(() => registry.get('codeagent')).toThrow(/No provider registered/);
    });

    it('should include available provider ids in error message', () => {
      const registry = new ProviderRegistryImpl();
      registry.register(createMockProvider('claude-code', 'Claude Code'));
      try {
        registry.get('codeagent');
        expect.unreachable('Should have thrown');
      } catch (error) {
        expect((error as Error).message).toContain('claude-code');
      }
    });

    it('should throw on getDefault when no providers registered', () => {
      const registry = new ProviderRegistryImpl();
      expect(() => registry.getDefault()).toThrow(/No provider registered/);
    });

    it('should return false for has() on unregistered provider', () => {
      const registry = new ProviderRegistryImpl();
      expect(registry.has('codeagent')).toBe(false);
    });

    it('should return provider infos matching registered providers', () => {
      const registry = new ProviderRegistryImpl();
      registry.register(createMockProvider('claude-code', 'Claude Code'));
      registry.register(createMockProvider('codeagent', 'CodeAgent'));
      // region CAC OpenCode provider registry coverage
      registry.register(createMockProvider('opencode', 'OpenCode'));
      // endregion CAC
      const infos = registry.getProviderInfos();
      expect(infos).toEqual([
        { id: 'claude-code', displayName: 'Claude Code' },
        { id: 'codeagent', displayName: 'CodeAgent' },
        // region CAC OpenCode provider registry coverage
        { id: 'opencode', displayName: 'OpenCode' },
        // endregion CAC
      ]);
    });
  });

  describe('real providers', () => {
    it('should return ClaudeCodeProvider instance for claude-code', () => {
      const provider = providerRegistry.get('claude-code');
      expect(provider).toBeInstanceOf(ClaudeCodeProvider);
      expect(provider.id).toBe('claude-code');
      expect(provider.displayName).toBe('Claude Code');
    });

    it('should return CodeAgentProvider instance for codeagent', () => {
      const provider = providerRegistry.get('codeagent');
      expect(provider).toBeInstanceOf(CodeAgentProvider);
      expect(provider.id).toBe('codeagent');
      expect(provider.displayName).toBe('CodeAgent');
    });

    // region CAC OpenCode provider registry coverage
    it('should return OpenCodeProvider instance for opencode', () => {
      const provider = providerRegistry.get('opencode');
      expect(provider).toBeInstanceOf(OpenCodeProvider);
      expect(provider.id).toBe('opencode');
      expect(provider.displayName).toBe('OpenCode');
    });
    // endregion CAC
  });
});
