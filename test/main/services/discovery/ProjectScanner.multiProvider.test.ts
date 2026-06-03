/**
 * Tests for ProjectScanner with multi-provider support.
 *
 * Tests: cliType constructor parameter, provider-specific paths,
 * CodeAgent scanner initialization.
 */

import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectScanner } from '../../../../src/main/services/discovery/ProjectScanner';
import { providerRegistry } from '../../../../src/main/services/providers';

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
