import { describe, expect, it } from 'vitest';

import { contextStorage } from '../../../src/renderer/services/contextStorage';

describe('contextStorage - cliType namespacing', () => {
  it('should build distinct snapshot keys for each provider in the same context', () => {
    expect(contextStorage.buildSnapshotKey('local', 'claude-code')).toBe(
      'context-snapshot:local:claude-code'
    );
    expect(contextStorage.buildSnapshotKey('local', 'codeagent')).toBe(
      'context-snapshot:local:codeagent'
    );
    expect(contextStorage.buildSnapshotKey('local', 'claude-code')).not.toBe(
      contextStorage.buildSnapshotKey('local', 'codeagent')
    );
  });
});
