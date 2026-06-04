// region CAC provider-aware path decoder tests
// Path decoder tests cover provider-specific CodeAgent path behavior.
// endregion CAC
/**
 * Tests for pathDecoder with multi-cliType support.
 *
 * Tests: cliType parameter on getProjectsBasePath/getTodosBasePath,
 * CodeAgent sanitizePath via provider, backward compatibility defaults.
 */

import * as path from 'path';
import { describe, expect, it } from 'vitest';

import {
  getProjectsBasePath,
  getTodosBasePath,
  isValidEncodedPath,
  extractProjectName,
} from '../../../src/main/utils/pathDecoder';

import { providerRegistry } from '../../../src/main/services/providers';

// =============================================================================
// Tests
// =============================================================================

describe('pathDecoder - multi-cliType', () => {
  describe('getProjectsBasePath', () => {
    it('should return ~/.claude/projects for claude-code (default)', () => {
      const result = getProjectsBasePath();
      expect(result).toContain('.claude');
      expect(result).toContain('projects');
    });

    it('should return ~/.claude/projects when explicitly passing claude-code', () => {
      const result = getProjectsBasePath('claude-code');
      expect(result).toContain('.claude');
      expect(result).toContain('projects');
    });

    it('should return CodeAgent projects path when passing codeagent', () => {
      const result = getProjectsBasePath('codeagent');
      expect(result).toContain('projects');
      // Should NOT contain .claude - CodeAgent uses .cac or env override
      expect(result).not.toContain('.claude');
    });

    it('should return different paths for different cliTypes', () => {
      const claudePath = getProjectsBasePath('claude-code');
      const codeAgentPath = getProjectsBasePath('codeagent');
      expect(claudePath).not.toBe(codeAgentPath);
    });
  });

  describe('getTodosBasePath', () => {
    it('should return ~/.claude/todos for claude-code (default)', () => {
      const result = getTodosBasePath();
      expect(result).toContain('.claude');
      expect(result).toContain('todos');
    });

    it('should return ~/.claude/todos when explicitly passing claude-code', () => {
      const result = getTodosBasePath('claude-code');
      expect(result).toContain('.claude');
      expect(result).toContain('todos');
    });

    it('should return CodeAgent todos path when passing codeagent', () => {
      const result = getTodosBasePath('codeagent');
      expect(result).toContain('todos');
      expect(result).not.toContain('.claude');
    });

    it('should return different paths for different cliTypes', () => {
      const claudePath = getTodosBasePath('claude-code');
      const codeAgentPath = getTodosBasePath('codeagent');
      expect(claudePath).not.toBe(codeAgentPath);
    });
  });

  describe('CodeAgent path via provider (sanitizePath)', () => {
    it('should use CodeAgent provider encodePath for codeagent cliType', () => {
      const provider = providerRegistry.get('codeagent');

      // Verify CodeAgent provider has custom encodePath
      expect(provider.encodePath).toBeDefined();
      expect(typeof provider.encodePath).toBe('function');

      // Verify CodeAgent provider has custom decodePath
      expect(provider.decodePath).toBeDefined();
      expect(typeof provider.decodePath).toBe('function');

      // For a simple path, encoding should work
      const simplePath = '/Users/test/project';
      const encoded = provider.encodePath!(simplePath);
      expect(encoded).toContain('Users');
      expect(encoded).toContain('project');
    });

    it('should not have custom encodePath for claude-code provider', () => {
      const provider = providerRegistry.get('claude-code');
      // Claude Code uses the default encodePath in pathDecoder.ts
      expect(provider.encodePath).toBeUndefined();
    });
  });

  describe('backward compatibility', () => {
    it('should default to claude-code when no cliType provided', () => {
      const defaultProjects = getProjectsBasePath();
      const explicitProjects = getProjectsBasePath('claude-code');
      expect(defaultProjects).toBe(explicitProjects);
    });

    it('should default to claude-code for todos when no cliType provided', () => {
      const defaultTodos = getTodosBasePath();
      const explicitTodos = getTodosBasePath('claude-code');
      expect(defaultTodos).toBe(explicitTodos);
    });
  });

  describe('isValidEncodedPath with codeagent cliType', () => {
    it('should accept simple non-empty names for codeagent', () => {
      expect(isValidEncodedPath('my-project', 'codeagent')).toBe(true);
      expect(isValidEncodedPath('project123', 'codeagent')).toBe(true);
      expect(isValidEncodedPath('My_Project', 'codeagent')).toBe(true);
    });

    it('should reject empty strings for codeagent', () => {
      expect(isValidEncodedPath('', 'codeagent')).toBe(false);
    });

    it('should reject names with path separators for codeagent', () => {
      expect(isValidEncodedPath('path/to/project', 'codeagent')).toBe(false);
      expect(isValidEncodedPath('path\\to\\project', 'codeagent')).toBe(false);
    });

    it('should accept names that would be invalid for claude-code', () => {
      // No leading dash — invalid for claude-code, valid for codeagent
      expect(isValidEncodedPath('nodash', 'codeagent')).toBe(true);
      expect(isValidEncodedPath('nodash', 'claude-code')).toBe(false);
    });

    it('should default to claude-code validation when cliType is omitted', () => {
      // No leading dash — should fail with default claude-code rules
      expect(isValidEncodedPath('nodash')).toBe(false);
      // Leading dash — should pass with default claude-code rules
      expect(isValidEncodedPath('-Users-name-project')).toBe(true);
    });
  });

  describe('extractProjectName with codeagent cliType', () => {
    it('should use provider decodePath for codeagent', () => {
      const provider = providerRegistry.get('codeagent');
      // encode then extract — should get the last segment
      const encoded = provider.encodePath!('/Users/test/my-project');
      const name = extractProjectName(encoded, undefined, 'codeagent');
      // CodeAgent decodePath converts dashes to path separators,
      // so "my-project" becomes "my/project" — last segment is "project"
      expect(name).toBeTruthy();
    });

    it('should prefer cwdHint over encoded path decoding', () => {
      // cwdHint always takes priority regardless of cliType
      const name = extractProjectName('any-encoded', '/Users/test/hint-project', 'codeagent');
      expect(name).toBe('hint-project');
    });

    it('should fall back to default decodePath on provider error', () => {
      // Passing a name that looks like claude-code encoded (starts with dash)
      // with codeagent cliType — provider decodePath handles it gracefully
      const name = extractProjectName('-Users-test-project', undefined, 'codeagent');
      // Should still produce a reasonable result
      expect(name).toBeTruthy();
    });
  });
});
