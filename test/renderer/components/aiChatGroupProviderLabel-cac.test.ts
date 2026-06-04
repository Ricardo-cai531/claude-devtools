import { readFileSync } from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

describe('AIChatGroup provider label', () => {
  it('uses the selected CLI provider for the agent display name', () => {
    const filePath = path.resolve(
      __dirname,
      '../../../src/renderer/components/chat/AIChatGroup.tsx'
    );
    const content = readFileSync(filePath, 'utf-8');

    expect(content).toContain("cliType === 'codeagent' ? 'CodeAgent' : 'Claude'");
    expect(content).toContain('s.selectedCliType');
    expect(content).toContain('{agentDisplayName}');
  });
});
