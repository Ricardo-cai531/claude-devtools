// region CAC shared CLI provider display labels
import type { CliType } from '@shared/types';

const CLI_PROVIDER_DISPLAY_NAMES: Record<CliType, string> = {
  'claude-code': 'Claude Code',
  codeagent: 'CodeAgent',
  opencode: 'OpenCode',
};

const CLI_PROVIDER_AGENT_NAMES: Record<CliType, string> = {
  'claude-code': 'Claude',
  codeagent: 'CodeAgent',
  opencode: 'OpenCode',
};

export function getCacCliProviderDisplayName(cliType: CliType | string | null | undefined): string {
  if (!cliType) return CLI_PROVIDER_DISPLAY_NAMES['claude-code'];
  return CLI_PROVIDER_DISPLAY_NAMES[cliType as CliType] ?? cliType;
}

export function getCacCliProviderAgentName(cliType: CliType | string | null | undefined): string {
  if (!cliType) return CLI_PROVIDER_AGENT_NAMES['claude-code'];
  return CLI_PROVIDER_AGENT_NAMES[cliType as CliType] ?? getCacCliProviderDisplayName(cliType);
}
// endregion CAC
