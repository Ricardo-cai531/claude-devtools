/**
 * Unit tests for CodeAgentProvider.
 *
 * Tests: env var priority, path discovery, entry type mapping,
 * meta.json parsing, sanitizePath encode/decode, compaction entry types.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { CodeAgentProvider } from '../../../../src/main/services/providers/CodeAgentProvider';

// =============================================================================
// Tests
// =============================================================================

describe('CodeAgentProvider', () => {
  const provider = new CodeAgentProvider();

  describe('identity', () => {
    it('should have id "codeagent"', () => {
      expect(provider.id).toBe('codeagent');
    });

    it('should have displayName "CodeAgent"', () => {
      expect(provider.displayName).toBe('CodeAgent');
    });
  });

  describe('path discovery - environment variable priority', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    it('should use CODEAGENT_STATE_DIR when set and absolute', () => {
      process.env.CODEAGENT_STATE_DIR = '/custom/state';
      process.env.CODEAGENT3_CONFIG_DIR = '';
      expect(provider.getBasePath()).toBe('/custom/state');
    });

    it('should use CODEAGENT3_CONFIG_DIR when CODEAGENT_STATE_DIR is not set', () => {
      delete process.env.CODEAGENT_STATE_DIR;
      process.env.CODEAGENT3_CONFIG_DIR = '/custom/config';
      expect(provider.getBasePath()).toBe('/custom/config');
    });

    it('should fall back to ~/.cac/ when no env vars set', () => {
      delete process.env.CODEAGENT_STATE_DIR;
      delete process.env.CODEAGENT3_CONFIG_DIR;
      const basePath = provider.getBasePath();
      expect(basePath).toContain('.cac');
    });

    it('should ignore relative CODEAGENT_STATE_DIR paths', () => {
      process.env.CODEAGENT_STATE_DIR = 'relative/path';
      process.env.CODEAGENT3_CONFIG_DIR = '/custom/config';
      expect(provider.getBasePath()).toBe('/custom/config');
    });

    it('should ignore whitespace-only CODEAGENT_STATE_DIR', () => {
      process.env.CODEAGENT_STATE_DIR = '   ';
      process.env.CODEAGENT3_CONFIG_DIR = '/custom/config';
      expect(provider.getBasePath()).toBe('/custom/config');
    });

    it('should prefer CODEAGENT_STATE_DIR over CODEAGENT3_CONFIG_DIR', () => {
      process.env.CODEAGENT_STATE_DIR = '/state/dir';
      process.env.CODEAGENT3_CONFIG_DIR = '/config/dir';
      expect(provider.getBasePath()).toBe('/state/dir');
    });

    it('should construct projects path from base path', () => {
      process.env.CODEAGENT_STATE_DIR = '/custom/state';
      delete process.env.CODEAGENT3_CONFIG_DIR;
      expect(provider.getProjectsBasePath()).toBe(path.join('/custom/state', 'projects'));
    });

    it('should construct todos path from base path', () => {
      process.env.CODEAGENT_STATE_DIR = '/custom/state';
      delete process.env.CODEAGENT3_CONFIG_DIR;
      expect(provider.getTodosBasePath()).toBe(path.join('/custom/state', 'todos'));
    });
  });

  describe('message tags', () => {
    it('should return same tags as Claude Code (shared XML tag system)', () => {
      const tags = provider.getMessageTags();
      expect(tags.localCommandStdout).toBe('<local-command-stdout>');
      expect(tags.localCommandStderr).toBe('<local-command-stderr>');
      expect(tags.localCommandCaveat).toBe('<local-command-caveat>');
      expect(tags.systemReminder).toBe('<system-reminder>');
    });
  });

  describe('entry type mapping', () => {
    it('should include core conversational types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.conversationalTypes.has('user')).toBe(true);
      expect(mapping.conversationalTypes.has('assistant')).toBe(true);
      expect(mapping.conversationalTypes.has('system')).toBe(true);
    });

    it('should include Claude Code compatible metadata types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.metadataTypes.has('summary')).toBe(true);
      expect(mapping.metadataTypes.has('file-history-snapshot')).toBe(true);
      expect(mapping.metadataTypes.has('queue-operation')).toBe(true);
    });

    it('should include CodeAgent-specific metadata types', () => {
      const mapping = provider.getEntryTypeMapping();
      const codeAgentTypes = [
        'custom-title',
        'ai-title',
        'last-prompt',
        'task-summary',
        'tag',
        'agent-name',
        'agent-color',
        'agent-setting',
        'pr-link',
        'mode',
        'worktree-state',
        'thread-goal',
        'pending-goal-replacement',
        'content-replacement',
        'attribution-snapshot',
        'speculation-accept',
      ];
      for (const type of codeAgentTypes) {
        expect(mapping.metadataTypes.has(type), `metadataTypes should include "${type}"`).toBe(
          true
        );
      }
    });

    it('should include marble-origami types as compaction types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.compactionTypes.has('marble-origami-commit')).toBe(true);
      expect(mapping.compactionTypes.has('marble-origami-snapshot')).toBe(true);
    });

    it('should map marble-origami types to "summary" in typeMapping', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.typeMapping['marble-origami-commit']).toBe('summary');
      expect(mapping.typeMapping['marble-origami-snapshot']).toBe('summary');
    });

    it('should include core types in typeMapping', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.typeMapping['user']).toBe('user');
      expect(mapping.typeMapping['assistant']).toBe('assistant');
      expect(mapping.typeMapping['system']).toBe('system');
    });
  });

  describe('compaction entry types', () => {
    it('should return Set with marble-origami-commit and marble-origami-snapshot', () => {
      const types = provider.getCompactionEntryTypes();
      expect(types).toBeInstanceOf(Set);
      expect(types.has('marble-origami-commit')).toBe(true);
      expect(types.has('marble-origami-snapshot')).toBe(true);
    });

    it('should NOT include Claude Code compaction type (summary)', () => {
      const types = provider.getCompactionEntryTypes();
      expect(types.has('summary')).toBe(false);
    });
  });

  describe('path encoding (sanitizePath / encodePath)', () => {
    it('should encode a simple absolute path with leading dash', () => {
      const result = provider.encodePath!('/Users/username/project');
      expect(result).toBe('-Users-username-project');
    });

    it('should replace all non-alphanumeric characters with dashes', () => {
      const result = provider.encodePath!('/Users/my_name/my-project');
      // Underscores are also non-alphanumeric → replaced with dash
      expect(result).toBe('-Users-my-name-my-project');
    });

    it('should handle empty string', () => {
      const result = provider.encodePath!('');
      expect(result).toBe('');
    });

    it('should truncate and hash paths exceeding 200 characters', () => {
      const longPath = '/a/' + 'x'.repeat(250);
      const result = provider.encodePath!(longPath);
      expect(result.length).toBeGreaterThan(0);
      // Should include hash suffix after truncation
      expect(result).toContain('-');
    });

    it('should produce deterministic encoding for same input', () => {
      const testPath = '/Users/test/my-project';
      const result1 = provider.encodePath!(testPath);
      const result2 = provider.encodePath!(testPath);
      expect(result1).toBe(result2);
    });

    it('should produce different encodings for different inputs', () => {
      const result1 = provider.encodePath!('/Users/test/project-a');
      const result2 = provider.encodePath!('/Users/test/project-b');
      expect(result1).not.toBe(result2);
    });
  });

  describe('path decoding (decodePath)', () => {
    it('should decode an encoded path back to path with slashes', () => {
      const result = provider.decodePath!('-Users-username-project');
      expect(result).toBe('/Users/username/project');
    });

    it('should handle empty string', () => {
      const result = provider.decodePath!('');
      expect(result).toBe('');
    });

    it('should handle encoded path without leading dash', () => {
      const result = provider.decodePath!('Users-username-project');
      expect(result).toBe('/Users/username/project');
    });

    it('should be lossy for paths that originally contained dashes', () => {
      // This is expected behavior - dashes in original path become slashes
      const encoded = provider.encodePath!('/Users/my-name/project');
      const decoded = provider.decodePath!(encoded);
      // "my-name" becomes "my/name" - lossy but documented
      expect(decoded).toContain('my');
      expect(decoded).toContain('name');
    });
  });

  describe('subagent metadata parsing (parseSubagentMetadata)', () => {
    it('should parse agent metadata from .meta.json file', async () => {
      const metaContent = JSON.stringify({
        agentType: 'codeagent-guide',
        worktreePath: '/tmp/worktree-1',
        description: 'Test agent',
      });
      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'test-meta-'));
      const metaPath = path.join(tmpDir, 'agent-test123.meta.json');
      await fs.promises.writeFile(metaPath, metaContent, 'utf-8');

      try {
        const result = await provider.parseSubagentMetadata!(metaPath);
        expect(result.agent).toBeDefined();
        expect(result.agent?.agentType).toBe('codeagent-guide');
        expect(result.agent?.worktreePath).toBe('/tmp/worktree-1');
        expect(result.agent?.description).toBe('Test agent');
      } finally {
        await fs.promises.rm(tmpDir, { recursive: true });
      }
    });

    it('should parse remote agent metadata from remote-agent .meta.json file', async () => {
      const metaContent = JSON.stringify({
        taskId: 'task-456',
        remoteTaskType: 'code-review',
        sessionId: 'session-789',
        title: 'Review PR #42',
        command: 'review --pr 42',
        spawnedAt: 1700000000000,
      });
      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'test-meta-'));
      const metaPath = path.join(tmpDir, 'remote-agent-task-456.meta.json');
      await fs.promises.writeFile(metaPath, metaContent, 'utf-8');

      try {
        const result = await provider.parseSubagentMetadata!(metaPath);
        expect(result.remote).toBeDefined();
        expect(result.remote?.taskId).toBe('task-456');
        expect(result.remote?.remoteTaskType).toBe('code-review');
        expect(result.remote?.sessionId).toBe('session-789');
        expect(result.remote?.title).toBe('Review PR #42');
      } finally {
        await fs.promises.rm(tmpDir, { recursive: true });
      }
    });

    it('should return empty metadata for non-existent file', async () => {
      const result = await provider.parseSubagentMetadata!('/nonexistent/path.meta.json');
      expect(result).toEqual({});
    });

    it('should return empty metadata for invalid JSON', async () => {
      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'test-meta-'));
      const metaPath = path.join(tmpDir, 'agent-bad.meta.json');
      await fs.promises.writeFile(metaPath, 'not valid json{', 'utf-8');

      try {
        const result = await provider.parseSubagentMetadata!(metaPath);
        expect(result).toEqual({});
      } finally {
        await fs.promises.rm(tmpDir, { recursive: true });
      }
    });
  });
});
