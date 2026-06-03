/**
 * Unit tests for ClaudeCodeProvider.
 *
 * Tests: path discovery, message tags, entry type mapping, compaction entry types.
 */

import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { ClaudeCodeProvider } from '../../../../src/main/services/providers/ClaudeCodeProvider';

// =============================================================================
// Tests
// =============================================================================

describe('ClaudeCodeProvider', () => {
  const provider = new ClaudeCodeProvider();

  describe('identity', () => {
    it('should have id "claude-code"', () => {
      expect(provider.id).toBe('claude-code');
    });

    it('should have displayName "Claude Code"', () => {
      expect(provider.displayName).toBe('Claude Code');
    });
  });

  describe('path discovery', () => {
    it('should return ~/.claude for base path', () => {
      const basePath = provider.getBasePath();
      expect(basePath).toContain('.claude');
    });

    it('should return ~/.claude/projects for projects base path', () => {
      const projectsPath = provider.getProjectsBasePath();
      expect(projectsPath).toBe(path.join(provider.getBasePath(), 'projects'));
    });

    it('should return ~/.claude/todos for todos base path', () => {
      const todosPath = provider.getTodosBasePath();
      expect(todosPath).toBe(path.join(provider.getBasePath(), 'todos'));
    });

    it('should respect basePathOverride', () => {
      const customProvider = new ClaudeCodeProvider();
      customProvider.setBasePathOverride('/custom/claude');
      expect(customProvider.getBasePath()).toBe('/custom/claude');
      expect(customProvider.getProjectsBasePath()).toBe(path.join('/custom/claude', 'projects'));
      expect(customProvider.getTodosBasePath()).toBe(path.join('/custom/claude', 'todos'));
    });

    it('should clear basePathOverride when set to null', () => {
      const customProvider = new ClaudeCodeProvider();
      const originalBase = customProvider.getBasePath();
      customProvider.setBasePathOverride('/custom/claude');
      expect(customProvider.getBasePath()).toBe('/custom/claude');
      customProvider.setBasePathOverride(null);
      expect(customProvider.getBasePath()).toBe(originalBase);
    });
  });

  describe('message tags', () => {
    it('should return all four tag types', () => {
      const tags = provider.getMessageTags();
      expect(tags).toHaveProperty('localCommandStdout');
      expect(tags).toHaveProperty('localCommandStderr');
      expect(tags).toHaveProperty('localCommandCaveat');
      expect(tags).toHaveProperty('systemReminder');
    });

    it('should return correct tag values', () => {
      const tags = provider.getMessageTags();
      expect(tags.localCommandStdout).toBe('<local-command-stdout>');
      expect(tags.localCommandStderr).toBe('<local-command-stderr>');
      expect(tags.localCommandCaveat).toBe('<local-command-caveat>');
      expect(tags.systemReminder).toBe('<system-reminder>');
    });
  });

  describe('entry type mapping', () => {
    it('should include user/assistant/system as conversational types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.conversationalTypes.has('user')).toBe(true);
      expect(mapping.conversationalTypes.has('assistant')).toBe(true);
      expect(mapping.conversationalTypes.has('system')).toBe(true);
    });

    it('should include summary and other types as metadata types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.metadataTypes.has('summary')).toBe(true);
      expect(mapping.metadataTypes.has('file-history-snapshot')).toBe(true);
      expect(mapping.metadataTypes.has('queue-operation')).toBe(true);
    });

    it('should include summary as compaction type', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.compactionTypes.has('summary')).toBe(true);
    });

    it('should have type mapping for all core entry types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.typeMapping['user']).toBe('user');
      expect(mapping.typeMapping['assistant']).toBe('assistant');
      expect(mapping.typeMapping['system']).toBe('system');
      expect(mapping.typeMapping['summary']).toBe('summary');
      expect(mapping.typeMapping['file-history-snapshot']).toBe('file-history-snapshot');
      expect(mapping.typeMapping['queue-operation']).toBe('queue-operation');
    });

    it('should NOT include CodeAgent-specific types', () => {
      const mapping = provider.getEntryTypeMapping();
      expect(mapping.typeMapping['custom-title']).toBeUndefined();
      expect(mapping.typeMapping['marble-origami-commit']).toBeUndefined();
      expect(mapping.typeMapping['pr-link']).toBeUndefined();
    });
  });

  describe('compaction entry types', () => {
    it('should return Set containing "summary"', () => {
      const types = provider.getCompactionEntryTypes();
      expect(types).toBeInstanceOf(Set);
      expect(types.has('summary')).toBe(true);
    });

    it('should NOT include CodeAgent compaction types', () => {
      const types = provider.getCompactionEntryTypes();
      expect(types.has('marble-origami-commit')).toBe(false);
      expect(types.has('marble-origami-snapshot')).toBe(false);
    });
  });
});
