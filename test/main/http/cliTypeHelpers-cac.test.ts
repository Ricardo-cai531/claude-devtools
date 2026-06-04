import { describe, expect, it } from 'vitest';

import { extractCliType } from '../../../src/main/http/cliTypeHelpers-cac';

describe('extractCliType', () => {
  it('returns codeagent when query cliType is codeagent', () => {
    expect(extractCliType({ query: { cliType: 'codeagent' } })).toBe('codeagent');
  });

  it('returns claude-code when query cliType is claude-code', () => {
    expect(extractCliType({ query: { cliType: 'claude-code' } })).toBe('claude-code');
  });

  it('defaults to claude-code when cliType is missing', () => {
    expect(extractCliType({ query: {} })).toBe('claude-code');
    expect(extractCliType({})).toBe('claude-code');
  });

  it('defaults to claude-code when cliType is invalid', () => {
    expect(extractCliType({ query: { cliType: 'unknown' } })).toBe('claude-code');
    expect(extractCliType({ query: { cliType: ['codeagent'] } })).toBe('claude-code');
  });
});
