import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  getOpenCodeDataPathCandidatesCac,
  OpenCodeProvider,
  setOpenCodeDataPathOverride,
} from '../../../../src/main/services/providers/OpenCodeProvider-cac';

describe('OpenCodeProvider', () => {
  afterEach(() => {
    setOpenCodeDataPathOverride(null);
  });

  it('uses opencode identity', () => {
    const provider = new OpenCodeProvider();
    expect(provider.id).toBe('opencode');
    expect(provider.displayName).toBe('OpenCode');
  });

  it('supports data path override', () => {
    const provider = new OpenCodeProvider();
    const dataPath = path.resolve('/tmp/opencode-data');
    setOpenCodeDataPathOverride(dataPath);
    expect(provider.getBasePath()).toBe(dataPath);
    expect(provider.getProjectsBasePath()).toBe(dataPath);
  });

  it('prefers the OpenCode XDG data directory on Windows', () => {
    const candidates = getOpenCodeDataPathCandidatesCac('win32', 'C:\\Users\\CXB', {
      LOCALAPPDATA: 'C:\\Users\\CXB\\AppData\\Local',
      APPDATA: 'C:\\Users\\CXB\\AppData\\Roaming',
    });

    expect(candidates[0]).toBe(path.join('C:\\Users\\CXB', '.local', 'share', 'opencode'));
    expect(candidates).toContain(path.join('C:\\Users\\CXB\\AppData\\Local', 'opencode'));
  });

  it('recognizes OpenCode compaction parts', () => {
    const provider = new OpenCodeProvider();
    expect(provider.getCompactionEntryTypes().has('compaction')).toBe(true);
  });

  it('returns provider message tag config', () => {
    const provider = new OpenCodeProvider();
    expect(provider.getMessageTags().localCommandStdout).toBe('<local-command-stdout>');
    expect(provider.getMessageTags().systemReminder).toBe('<system-reminder>');
  });
});
