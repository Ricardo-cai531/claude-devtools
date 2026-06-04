/**
 * Tests for DataCache.buildKey() and parseKey() with cliType support.
 *
 * Tests: cliType-prefixed keys, legacy key format, parseKey round-trip.
 */

import { describe, expect, it } from 'vitest';

import { DataCache } from '../../../../src/main/services/infrastructure/DataCache';

// =============================================================================
// Tests
// =============================================================================

describe('DataCache - cliType-aware keys', () => {
  describe('buildKey', () => {
    it('should produce legacy format for claude-code (default)', () => {
      const key = DataCache.buildKey('proj1', 'sess1');
      expect(key).toBe('proj1/sess1');
    });

    it('should produce legacy format when explicitly passing claude-code', () => {
      const key = DataCache.buildKey('proj1', 'sess1', 'claude-code');
      expect(key).toBe('proj1/sess1');
    });

    it('should prefix key with cliType for codeagent', () => {
      const key = DataCache.buildKey('proj1', 'sess1', 'codeagent');
      expect(key).toBe('codeagent:proj1/sess1');
    });

    it('should prefix key with any non-claude-code cliType', () => {
      const key = DataCache.buildKey('proj1', 'sess1', 'aider');
      expect(key).toBe('aider:proj1/sess1');
    });

    it('should produce different keys for same project/session with different cliTypes', () => {
      const claudeKey = DataCache.buildKey('proj1', 'sess1', 'claude-code');
      const codeagentKey = DataCache.buildKey('proj1', 'sess1', 'codeagent');
      expect(claudeKey).not.toBe(codeagentKey);
    });
  });

  describe('parseKey', () => {
    it('should parse legacy format without cliType', () => {
      const result = DataCache.parseKey('proj1/sess1');
      expect(result).toEqual({ projectId: 'proj1', sessionId: 'sess1' });
    });

    it('should parse cliType-prefixed key', () => {
      const result = DataCache.parseKey('codeagent:proj1/sess1');
      expect(result).toEqual({ cliType: 'codeagent', projectId: 'proj1', sessionId: 'sess1' });
    });

    it('should return null for invalid key format', () => {
      expect(DataCache.parseKey('')).toBeNull();
      expect(DataCache.parseKey('no-slash')).toBeNull();
    });

    it('should round-trip buildKey → parseKey for claude-code', () => {
      const key = DataCache.buildKey('myProject', 'abc123', 'claude-code');
      const parsed = DataCache.parseKey(key);
      expect(parsed).toEqual({ projectId: 'myProject', sessionId: 'abc123' });
    });

    it('should round-trip buildKey → parseKey for codeagent', () => {
      const key = DataCache.buildKey('myProject', 'abc123', 'codeagent');
      const parsed = DataCache.parseKey(key);
      expect(parsed).toEqual({
        cliType: 'codeagent',
        projectId: 'myProject',
        sessionId: 'abc123',
      });
    });
  });
});
