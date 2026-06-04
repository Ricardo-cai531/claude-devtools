// region CAC provider-scoped scanner tests
// ProjectScanner tests cover provider-scoped CodeAgent discovery additions.
// endregion CAC
/**
 * Tests for ProjectScanner with multi-provider support.
 *
 * Tests: cliType constructor parameter, provider-specific paths,
 * CodeAgent scanner initialization.
 */

import * as path from 'path';
import { Readable } from 'stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectScanner } from '../../../../src/main/services/discovery/ProjectScanner';
import { providerRegistry } from '../../../../src/main/services/providers';

import type {
  FileSystemProvider,
  FsDirent,
  FsStatResult,
  ReadStreamOptions,
} from '../../../../src/main/services/infrastructure/FileSystemProvider';

// =============================================================================
// Mocks
// =============================================================================

vi.mock('../../../../src/main/services/infrastructure/LocalFileSystemProvider', () => ({
  LocalFileSystemProvider: vi.fn().mockImplementation(() => ({
    type: 'local',
    exists: vi.fn().mockResolvedValue(false),
    readdir: vi.fn().mockResolvedValue([]),
    stat: vi.fn().mockResolvedValue({ mtimeMs: 0, birthtimeMs: 0, size: 0 }),
    readFile: vi.fn().mockResolvedValue(''),
  })),
}));

function createDirent(name: string, type: 'file' | 'directory'): FsDirent {
  return {
    name,
    isFile: () => type === 'file',
    isDirectory: () => type === 'directory',
    mtimeMs: 1_700_000_000_000,
    birthtimeMs: 1_700_000_000_000,
    size: type === 'file' ? 128 : 0,
  };
}

function createStat(type: 'file' | 'directory'): FsStatResult {
  return {
    size: type === 'file' ? 128 : 0,
    mtimeMs: 1_700_000_000_000,
    birthtimeMs: 1_700_000_000_000,
    isFile: () => type === 'file',
    isDirectory: () => type === 'directory',
  };
}

function createMemoryFs(entries: Record<string, FsDirent[]>): FileSystemProvider {
  const normalizedEntries = new Map(
    Object.entries(entries).map(([key, value]) => [path.normalize(key), value])
  );
  const filePaths = new Set<string>();

  for (const [dirPath, dirEntries] of normalizedEntries.entries()) {
    for (const entry of dirEntries) {
      if (entry.isFile()) {
        filePaths.add(path.join(dirPath, entry.name));
      }
    }
  }

  return {
    type: 'ssh',
    exists: vi.fn(async (filePath: string) => {
      const normalized = path.normalize(filePath);
      return normalizedEntries.has(normalized) || filePaths.has(normalized);
    }),
    readFile: vi.fn(async () => ''),
    stat: vi.fn(async (filePath: string) =>
      filePaths.has(path.normalize(filePath)) ? createStat('file') : createStat('directory')
    ),
    readdir: vi.fn(async (dirPath: string) => normalizedEntries.get(path.normalize(dirPath)) ?? []),
    createReadStream: vi.fn((_filePath: string, _opts?: ReadStreamOptions) =>
      Readable.from([''])
    ),
    dispose: vi.fn(),
  };
}

// =============================================================================
// Tests
// =============================================================================

describe('ProjectScanner - multi-provider', () => {
  describe('constructor with cliType', () => {
    it('should default to claude-code when no cliType provided', () => {
      const scanner = new ProjectScanner();
      const projectsDir = scanner.getProjectsDir();
      expect(projectsDir).toContain('.claude');
      expect(projectsDir).toContain('projects');
    });

    it('should use claude-code paths when explicitly passing claude-code', () => {
      const scanner = new ProjectScanner('claude-code');
      const projectsDir = scanner.getProjectsDir();
      expect(projectsDir).toContain('.claude');
    });

    it('should use codeagent paths when passing codeagent', () => {
      const scanner = new ProjectScanner('codeagent');
      const projectsDir = scanner.getProjectsDir();
      expect(projectsDir).toContain('projects');
      expect(projectsDir).not.toContain('.claude');
    });

    it('should return different projects dirs for different cliTypes', () => {
      const claudeScanner = new ProjectScanner('claude-code');
      const codeAgentScanner = new ProjectScanner('codeagent');
      expect(claudeScanner.getProjectsDir()).not.toBe(codeAgentScanner.getProjectsDir());
    });

    it('should return different todos dirs for different cliTypes', () => {
      const claudeScanner = new ProjectScanner('claude-code');
      const codeAgentScanner = new ProjectScanner('codeagent');
      expect(claudeScanner.getTodosDir()).not.toBe(codeAgentScanner.getTodosDir());
    });
  });

  describe('constructor with explicit paths override', () => {
    it('should use provided projectsDir instead of provider default', () => {
      const scanner = new ProjectScanner('claude-code', '/custom/projects', '/custom/todos');
      expect(scanner.getProjectsDir()).toBe('/custom/projects');
      expect(scanner.getTodosDir()).toBe('/custom/todos');
    });

    it('should use provided paths even for codeagent cliType', () => {
      const scanner = new ProjectScanner('codeagent', '/custom/cac/projects', '/custom/cac/todos');
      expect(scanner.getProjectsDir()).toBe('/custom/cac/projects');
      expect(scanner.getTodosDir()).toBe('/custom/cac/todos');
    });
  });

  describe('scan with cliType', () => {
    let warnSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      // Suppress expected console.warn from "Projects directory does not exist"
      warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      warnSpy.mockRestore();
    });

    it('should return empty array when projects directory does not exist', async () => {
      const scanner = new ProjectScanner('codeagent');
      const projects = await scanner.scan();
      expect(projects).toEqual([]);
    });

    it('should return empty array for claude-code when directory does not exist', async () => {
      const scanner = new ProjectScanner('claude-code');
      const projects = await scanner.scan();
      expect(projects).toEqual([]);
    });
  });

  describe('provider-scoped discovery', () => {
    it('should use the scanner cliType when scan is called without cliType', async () => {
      const codeagentProjectsDir = path.join('virtual', 'codeagent', 'projects');
      const codeagentTodosDir = path.join('virtual', 'codeagent', 'todos');
      const projectDir = 'codeagent-project';
      const sessionFile = '11111111-1111-4111-8111-111111111111.jsonl';
      const fsProvider = createMemoryFs({
        [codeagentProjectsDir]: [createDirent(projectDir, 'directory')],
        [path.join(codeagentProjectsDir, projectDir)]: [createDirent(sessionFile, 'file')],
      });

      const scanner = new ProjectScanner(
        'codeagent',
        codeagentProjectsDir,
        codeagentTodosDir,
        fsProvider
      );

      const projects = await scanner.scan();

      expect(projects).toHaveLength(1);
      expect(projects[0].id).toBe(projectDir);
      expect(projects[0].sessions).toEqual(['11111111-1111-4111-8111-111111111111']);
      expect(fsProvider.readdir).toHaveBeenCalledWith(codeagentProjectsDir);
    });

    it('should not fall back to claude-code when the selected provider directory is missing', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const codeagentProjectsDir = path.join('virtual', 'codeagent', 'projects');
      const claudeProjectsDir = path.join('virtual', 'claude', 'projects');
      const claudeProjectDir = '-Users-test-claude-project';
      const fsProvider = createMemoryFs({
        [claudeProjectsDir]: [createDirent(claudeProjectDir, 'directory')],
      });

      const scanner = new ProjectScanner(
        'codeagent',
        codeagentProjectsDir,
        path.join('virtual', 'codeagent', 'todos'),
        fsProvider
      );

      try {
        const projects = await scanner.scan();

        expect(projects).toEqual([]);
        expect(fsProvider.readdir).not.toHaveBeenCalledWith(claudeProjectsDir);
      } finally {
        warnSpy.mockRestore();
      }
    });
  });

  describe('provider consistency', () => {
    it('should use same projects base path as provider registry', () => {
      const scanner = new ProjectScanner('codeagent');
      const provider = providerRegistry.get('codeagent');
      expect(scanner.getProjectsDir()).toBe(provider.getProjectsBasePath());
    });

    it('should use same todos base path as provider registry', () => {
      const scanner = new ProjectScanner('codeagent');
      const provider = providerRegistry.get('codeagent');
      expect(scanner.getTodosDir()).toBe(provider.getTodosBasePath());
    });
  });
});
