/**
 * Tests for MessageClassifier with provider-aware compaction.
 *
 * Tests: provider-aware compaction recognition (marble-origami-commit as compact),
 * unknown entry type tolerance, CodeAgent metadata type classification.
 */

import { describe, expect, it } from 'vitest';

import { classifyMessages } from '../../../../src/main/services/parsing/MessageClassifier';
import type { ParsedMessage } from '../../../../src/main/types';

// =============================================================================
// Test Helpers
// =============================================================================

function createMessage(overrides: Partial<ParsedMessage>): ParsedMessage {
  return {
    uuid: 'test-uuid',
    parentUuid: null,
    type: 'user',
    timestamp: new Date(),
    content: '',
    isSidechain: false,
    isMeta: false,
    toolCalls: [],
    toolResults: [],
    ...overrides,
  };
}

// =============================================================================
// Tests
// =============================================================================

describe('MessageClassifier - provider-aware', () => {
  describe('compaction with claude-code provider (default)', () => {
    it('should classify summary type with isCompactSummary as compact', () => {
      const message = createMessage({
        type: 'user',
        content: 'Summary of previous conversation...',
        isCompactSummary: true,
      });
      const [result] = classifyMessages([message]);
      expect(result.category).toBe('compact');
    });

    it('should classify summary type without isCompactSummary as hardNoise', () => {
      // summary type without isCompactSummary is caught by isParsedHardNoiseMessage first
      // (hardNoise check runs before metadata check)
      const message = createMessage({
        type: 'summary' as ParsedMessage['type'],
        content: 'Summary without compact flag',
      });
      const [result] = classifyMessages([message]);
      expect(result.category).toBe('hardNoise');
    });
  });

  describe('compaction with codeagent provider', () => {
    it('should classify marble-origami-commit type as compact', () => {
      const message = createMessage({
        type: 'marble-origami-commit' as ParsedMessage['type'],
        content: 'Compaction commit entry',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('compact');
    });

    it('should classify marble-origami-snapshot type as compact', () => {
      const message = createMessage({
        type: 'marble-origami-snapshot' as ParsedMessage['type'],
        content: 'Compaction snapshot entry',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('compact');
    });
  });

  describe('CodeAgent metadata types', () => {
    it('should classify custom-title as metadata', () => {
      const message = createMessage({
        type: 'custom-title' as ParsedMessage['type'],
        content: 'My Session Title',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('metadata');
    });

    it('should classify pr-link as metadata', () => {
      const message = createMessage({
        type: 'pr-link' as ParsedMessage['type'],
        content: '{"prNumber": 42}',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('metadata');
    });

    it('should classify tag as metadata', () => {
      const message = createMessage({
        type: 'tag' as ParsedMessage['type'],
        content: 'important',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('metadata');
    });

    it('should classify mode as metadata', () => {
      const message = createMessage({
        type: 'mode' as ParsedMessage['type'],
        content: 'coordinator',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('metadata');
    });

    it('should classify thread-goal as metadata', () => {
      const message = createMessage({
        type: 'thread-goal' as ParsedMessage['type'],
        content: 'Fix the authentication bug',
      });
      const [result] = classifyMessages([message], 'codeagent');
      expect(result.category).toBe('metadata');
    });
  });

  describe('unknown entry type tolerance', () => {
    it('should classify completely unknown entry types as ai (fallback)', () => {
      const message = createMessage({
        type: 'future-unknown-type' as ParsedMessage['type'],
        content: 'Some future entry type',
      });
      const [result] = classifyMessages([message]);
      // Unknown types not in metadataTypes/compactionTypes fall through to 'ai'
      expect(result.category).toBe('ai');
    });

    it('should not throw on unknown entry types with codeagent provider', () => {
      const message = createMessage({
        type: 'brand-new-entry-type' as ParsedMessage['type'],
        content: 'Future CodeAgent entry',
      });
      expect(() => classifyMessages([message], 'codeagent')).not.toThrow();
    });
  });

  describe('provider isolation', () => {
    it('should not classify codeagent compaction types as compact under claude-code', () => {
      const message = createMessage({
        type: 'marble-origami-commit' as ParsedMessage['type'],
        content: 'Compaction commit',
      });
      const [result] = classifyMessages([message], 'claude-code');
      // Not in claude-code's compactionEntryTypes, falls to 'ai'
      expect(result.category).toBe('ai');
    });
  });
});
