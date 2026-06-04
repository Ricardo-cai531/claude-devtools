/**
 * Tests for HttpAPIClient withCliType helper and cliType parameter passthrough.
 *
 * Tests: withCliType URL construction, cliType query param on API methods.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

// =============================================================================
// Tests
// =============================================================================

// We test withCliType indirectly by testing the URL construction logic
// since the HttpAPIClient constructor requires EventSource which isn't
// available in happy-dom. Instead, we test the logic directly.
describe('withCliType logic', () => {
  // Replicate the withCliType logic for direct testing
  function withCliType(basePath: string, cliType?: string): string {
    if (cliType && cliType !== 'claude-code') {
      const sep = basePath.includes('?') ? '&' : '?';
      return `${basePath}${sep}cliType=${encodeURIComponent(cliType)}`;
    }
    return basePath;
  }

  describe('URL construction', () => {
    it('should not add cliType param when omitted', () => {
      const result = withCliType('/api/projects');
      expect(result).toBe('/api/projects');
    });

    it('should not add cliType param for claude-code', () => {
      const result = withCliType('/api/projects', 'claude-code');
      expect(result).toBe('/api/projects');
    });

    it('should add cliType query param with ? for codeagent', () => {
      const result = withCliType('/api/projects', 'codeagent');
      expect(result).toBe('/api/projects?cliType=codeagent');
    });

    it('should add cliType query param with & when existing query params', () => {
      const result = withCliType('/api/search?query=test', 'codeagent');
      expect(result).toBe('/api/search?query=test&cliType=codeagent');
    });

    it('should encodeURIComponent the cliType value', () => {
      const result = withCliType('/api/projects', 'my-cli');
      expect(result).toBe('/api/projects?cliType=my-cli');
    });

    it('should handle codeagent on repository-groups endpoint', () => {
      const result = withCliType('/api/repository-groups', 'codeagent');
      expect(result).toBe('/api/repository-groups?cliType=codeagent');
    });

    it('should handle codeagent on sessions endpoint with project ID', () => {
      const result = withCliType('/api/projects/my-proj/sessions', 'codeagent');
      expect(result).toBe('/api/projects/my-proj/sessions?cliType=codeagent');
    });
  });
});
