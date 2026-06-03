/**
 * Tests for IPC handler cliType parameter passthrough.
 *
 * Tests: cliType parameter behavior, get-providers channel,
 * defaults to claude-code, serialization safety.
 */

import { describe, expect, it, vi } from 'vitest';

import { providerRegistry } from '../../../src/main/services/providers';
import { DEFAULT_CLI_TYPE } from '../../../src/shared/types';

// =============================================================================
// Tests
// =============================================================================

describe('IPC - cliType passthrough', () => {
  describe('get-providers handler', () => {
    it('should return provider infos from registry', () => {
      const infos = providerRegistry.getProviderInfos();
      expect(infos).toHaveLength(2);
      expect(infos.map((i) => i.id)).toContain('claude-code');
      expect(infos.map((i) => i.id)).toContain('codeagent');
    });

    it('should return only id and displayName (no methods)', () => {
      const infos = providerRegistry.getProviderInfos();
      for (const info of infos) {
        expect(Object.keys(info)).toEqual(['id', 'displayName']);
        expect(typeof info.id).toBe('string');
        expect(typeof info.displayName).toBe('string');
      }
    });
  });

  describe('cliType parameter behavior', () => {
    it('should resolve claude-code provider paths', () => {
      const provider = providerRegistry.get('claude-code');
      expect(provider.getProjectsBasePath()).toContain('.claude');
      expect(provider.getProjectsBasePath()).toContain('projects');
    });

    it('should resolve codeagent provider paths', () => {
      const provider = providerRegistry.get('codeagent');
      expect(provider.getProjectsBasePath()).toContain('projects');
      expect(provider.getProjectsBasePath()).not.toContain('.claude');
    });

    it('should default to claude-code for undefined cliType', () => {
      // Simulating the IPC pattern: (cliType as CliType) ?? DEFAULT_CLI_TYPE
      const effectiveCliType = undefined ?? DEFAULT_CLI_TYPE;
      expect(effectiveCliType).toBe('claude-code');

      const provider = providerRegistry.get(effectiveCliType as 'claude-code');
      expect(provider.id).toBe('claude-code');
    });

    it('should use codeagent when explicitly provided', () => {
      const cliType = 'codeagent';
      const provider = providerRegistry.get(cliType);
      expect(provider.id).toBe('codeagent');
    });
  });

  describe('IPC serialization safety', () => {
    it('provider infos should be JSON-serializable', () => {
      const infos = providerRegistry.getProviderInfos();
      const serialized = JSON.stringify(infos);
      const parsed = JSON.parse(serialized);
      expect(parsed).toEqual(infos);
    });

    it('should not include Set or function types in provider infos', () => {
      const infos = providerRegistry.getProviderInfos();
      const serialized = JSON.stringify(infos);
      expect(serialized).not.toContain('Set');
      expect(serialized).not.toContain('function');
    });
  });
});
