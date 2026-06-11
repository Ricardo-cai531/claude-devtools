/**
 * CAC: OpenCode provider support.
 *
 * OpenCode stores current sessions in a SQLite database under its data
 * directory instead of JSONL project folders. The provider still implements
 * the common interface so registry/UI code can treat it as a built-in CLI.
 */

import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

import type { CliType, EntryTypeMapping, MessageTagConfig } from '@shared/types';

import {
  LOCAL_COMMAND_CAVEAT_TAG,
  LOCAL_COMMAND_STDERR_TAG,
  LOCAL_COMMAND_STDOUT_TAG,
  SYSTEM_REMINDER_TAG,
} from '../../constants/messageTags';
import type { CliProvider } from '../../types/cliProvider';

let openCodeDataPathOverride: string | null = null;

export function setOpenCodeDataPathOverride(dataPath: string | null | undefined): void {
  openCodeDataPathOverride = dataPath ?? null;
}

export function getAutoDetectedOpenCodeDataPath(): string {
  return resolveOpenCodeDataPath();
}

export class OpenCodeProvider implements CliProvider {
  readonly id: CliType = 'opencode';
  readonly displayName = 'OpenCode';

  getBasePath(): string {
    return openCodeDataPathOverride ?? resolveOpenCodeDataPath();
  }

  getProjectsBasePath(): string {
    return this.getBasePath();
  }

  getTodosBasePath(): string {
    return path.join(this.getBasePath(), 'storage', 'todo');
  }

  getMessageTags(): MessageTagConfig {
    return {
      localCommandStdout: LOCAL_COMMAND_STDOUT_TAG,
      localCommandStderr: LOCAL_COMMAND_STDERR_TAG,
      localCommandCaveat: LOCAL_COMMAND_CAVEAT_TAG,
      systemReminder: SYSTEM_REMINDER_TAG,
    };
  }

  getEntryTypeMapping(): EntryTypeMapping {
    return {
      conversationalTypes: new Set(['user', 'assistant', 'system']),
      metadataTypes: new Set(['session', 'message', 'part', 'todo']),
      compactionTypes: new Set(['compaction']),
      typeMapping: {
        user: 'user',
        assistant: 'assistant',
        system: 'system',
        compaction: 'summary',
      },
    };
  }

  getCompactionEntryTypes(): Set<string> {
    return new Set(['compaction']);
  }

  encodePath(absolutePath: string): string {
    if (!absolutePath) return '';
    const encoded = absolutePath.replace(/[/\\]/g, '-');
    return encoded.startsWith('-') ? encoded : `-${encoded}`;
  }

  decodePath(encodedPath: string): string {
    if (!encodedPath) return '';
    const withoutLeadingDash = encodedPath.startsWith('-') ? encodedPath.slice(1) : encodedPath;
    const decoded = withoutLeadingDash.replace(/-/g, path.sep);
    if (/^[a-zA-Z]:/.test(decoded)) return decoded;
    return `${path.sep}${decoded}`;
  }
}

function resolveOpenCodeDataPath(): string {
  const explicit = process.env.OPENCODE_DATA_DIR?.trim();
  if (explicit && path.isAbsolute(explicit)) return explicit;

  const candidates = getOpenCodeDataPathCandidatesCac(
    process.platform,
    os.homedir(),
    process.env
  );
  const existing = candidates.find((candidate) => {
    try {
      return fs.statSync(candidate).isDirectory();
    } catch {
      return false;
    }
  });

  return existing ?? candidates[0];
}

// region CAC OpenCode data directory candidates
export function getOpenCodeDataPathCandidatesCac(
  platform: NodeJS.Platform,
  homeDir: string,
  env: NodeJS.ProcessEnv
): string[] {
  if (platform === 'win32') {
    return dedupePaths([
      path.join(homeDir, '.local', 'share', 'opencode'),
      env.XDG_DATA_HOME ? path.join(env.XDG_DATA_HOME, 'opencode') : '',
      env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'opencode') : '',
      env.APPDATA ? path.join(env.APPDATA, 'opencode') : '',
      path.join(homeDir, 'opencode'),
    ]);
  }

  if (platform === 'darwin') {
    return dedupePaths([
      path.join(homeDir, 'Library', 'Application Support', 'opencode'),
      env.XDG_DATA_HOME ? path.join(env.XDG_DATA_HOME, 'opencode') : '',
      path.join(homeDir, '.local', 'share', 'opencode'),
    ]);
  }

  return dedupePaths([
    path.join(env.XDG_DATA_HOME || path.join(homeDir, '.local', 'share'), 'opencode'),
  ]);
}

function dedupePaths(paths: string[]): string[] {
  const seen = new Set<string>();
  return paths.filter((candidate) => {
    if (!candidate) return false;
    const key = path.normalize(candidate).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
// endregion CAC
