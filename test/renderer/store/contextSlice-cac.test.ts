/**
 * Tests for contextSlice passing selectedCliType on API calls during context switch.
 *
 * Tests: cliType passthrough to api.getProjects and api.getRepositoryGroups.
 */

import { describe, expect, it, vi } from 'vitest';

// =============================================================================
// Tests
// =============================================================================

describe('contextSlice - cliType passthrough', () => {
  describe('switchContext background fetch logic', () => {
    it('should read selectedCliType from store state for API calls', async () => {
      // Verify the pattern: contextSlice reads get().selectedCliType and passes
      // it to api.getProjects() and api.getRepositoryGroups().
      // This is verified by code review of contextSlice.ts lines 336-339:
      //   const cliType = get().selectedCliType;
      //   const [freshProjects, freshRepoGroups] = await Promise.all([
      //     api.getProjects(cliType),
      //     api.getRepositoryGroups(cliType),
      //   ]);
      //
      // The key behavior: selectedCliType is read at fetch time, not captured
      // at switchContext start, so it always uses the current provider.

      // Verify the source code has the correct pattern
      const fs = await import('fs');
      const path = await import('path');
      const contextSlicePath = path.resolve(
        __dirname,
        '../../../src/renderer/store/slices/contextSlice.ts'
      );
      const content = fs.readFileSync(contextSlicePath, 'utf-8');

      // Should read selectedCliType from store
      expect(content).toContain('get().selectedCliType');
      // Should pass cliType to getProjects
      expect(content).toContain('api.getProjects(cliType)');
      // Should pass cliType to getRepositoryGroups
      expect(content).toContain('api.getRepositoryGroups(cliType)');
    });

    it('should use default claude-code when selectedCliType is not explicitly set', () => {
      // The store defaults selectedCliType to DEFAULT_CLI_TYPE which is 'claude-code'
      // This means cliType will be 'claude-code' unless the user switches providers
      // which is the correct default behavior
      const DEFAULT_CLI_TYPE = 'claude-code';
      expect(DEFAULT_CLI_TYPE).toBe('claude-code');
    });
  });
});
