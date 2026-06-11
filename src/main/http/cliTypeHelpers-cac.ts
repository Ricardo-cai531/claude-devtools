// CAC: Shared HTTP cliType helpers added for provider-aware CodeAgent routing.
/**
 * Shared helpers for HTTP route handlers.
 */

import { DEFAULT_CLI_TYPE, type CliType } from '@shared/types';

/**
 * Extracts and validates `cliType` from a Fastify request's query string.
 * Returns the validated CliType or defaults to DEFAULT_CLI_TYPE ('claude-code').
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Fastify request.query types vary per route
export function extractCliType(request: { query?: any }): CliType {
  const raw = request.query?.cliType;
  if (raw === 'codeagent' || raw === 'claude-code' || raw === 'opencode') return raw;
  return DEFAULT_CLI_TYPE;
}
