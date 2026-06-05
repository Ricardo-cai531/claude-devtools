import { describe, expect, it } from 'vitest';

import {
  auditDiffCAC,
  findFileNameFindingsCAC,
  findMarkerFindingsCAC,
  hasCACFileSuffixCAC,
  hasCACRegionPairCAC,
  hasExplicitCACMarkerCAC,
  parseAddedLinesByFileCAC,
  parseNameStatusCAC,
} from '../../scripts/cac-sync-audit-cac.js';

const emptyConfigCAC = {
  baseline: 'baseline',
  fileNameExceptions: [],
  markerExceptions: [],
};

describe('cac sync audit', () => {
  it('detects -cac filename suffixes', () => {
    expect(hasCACFileSuffixCAC('src/main/http/cliTypeHelpers-cac.ts')).toBe(true);
    expect(hasCACFileSuffixCAC('test/main/http/cliTypeHelpers-cac.test.ts')).toBe(true);
    expect(hasCACFileSuffixCAC('src/main/http/cliTypeHelpers.ts')).toBe(false);
  });

  it('reports auditable new files without -cac suffixes', () => {
    const entries = parseNameStatusCAC(
      ['A\tsrc/main/http/cliTypeHelpers.ts', 'A\tscripts/cac-sync-audit-cac.js'].join('\n'),
    );

    expect(findFileNameFindingsCAC(entries, emptyConfigCAC)).toEqual([
      {
        type: 'filename',
        path: 'src/main/http/cliTypeHelpers.ts',
        message: 'New CAC-only file should use a -cac suffix or document an exception.',
      },
    ]);
  });

  it('allows documented filename exceptions', () => {
    const entries = parseNameStatusCAC('A\tsrc/main/http/cliTypeHelpers.ts');
    const findings = findFileNameFindingsCAC(entries, {
      ...emptyConfigCAC,
      fileNameExceptions: [
        {
          path: 'src/main/http/cliTypeHelpers.ts',
          reason: 'Framework constrained.',
        },
      ],
    });

    expect(findings).toEqual([]);
  });

  it('detects CAC region, identifier, and file-path markers', () => {
    expect(hasExplicitCACMarkerCAC('// #region CAC provider state')).toBe(true);
    expect(hasExplicitCACMarkerCAC('// endregion CAC')).toBe(true);
    expect(hasExplicitCACMarkerCAC('export function buildCliTypeParamsCAC() {}')).toBe(true);
    expect(hasExplicitCACMarkerCAC("import './cliTypeHelpers-cac';")).toBe(true);
  });

  it('requires a CAC region pair for upstream-file additions', () => {
    expect(
      hasCACRegionPairCAC(['// region CAC provider state', 'const value = true;', '// endregion CAC'].join('\n')),
    ).toBe(true);
    expect(hasCACRegionPairCAC('const value = true; // CAC: provider state')).toBe(false);
  });

  it('does not treat cache words as CAC markers', () => {
    expect(hasExplicitCACMarkerCAC('const cached = cache.get(key);')).toBe(false);
    expect(hasExplicitCACMarkerCAC('function invalidateCache() {}')).toBe(false);
  });

  it('reports added upstream-file lines without explicit CAC markers', () => {
    const addedLines = parseAddedLinesByFileCAC(
      [
        'diff --git a/src/main/http/projects.ts b/src/main/http/projects.ts',
        '+++ b/src/main/http/projects.ts',
        '+const cliType = request.query.cliType;',
      ].join('\n'),
    );

    expect(findMarkerFindingsCAC(addedLines, emptyConfigCAC)).toEqual([
      {
        type: 'marker',
        path: 'src/main/http/projects.ts',
        message: 'Added lines should be wrapped in a CAC region or documented exception.',
      },
    ]);
  });

  it('does not require file-wide CAC regions in -cac files', () => {
    const addedLines = parseAddedLinesByFileCAC(
      [
        'diff --git a/src/main/http/webSupport-cac.ts b/src/main/http/webSupport-cac.ts',
        '+++ b/src/main/http/webSupport-cac.ts',
        '+export function registerWebSupportRoutes() {}',
      ].join('\n'),
    );

    expect(findMarkerFindingsCAC(addedLines, emptyConfigCAC)).toEqual([]);
  });

  it('accepts added upstream-file lines with explicit CAC markers', () => {
    const addedLines = parseAddedLinesByFileCAC(
      [
        'diff --git a/src/main/http/projects.ts b/src/main/http/projects.ts',
        '+++ b/src/main/http/projects.ts',
        '+// #region CAC provider route selection',
        '+const cliType = request.query.cliType;',
        '+// #endregion CAC',
      ].join('\n'),
    );

    expect(findMarkerFindingsCAC(addedLines, emptyConfigCAC)).toEqual([]);
  });

  it('combines filename and marker findings from diff data', () => {
    const findings = auditDiffCAC({
      nameStatus: 'A\tsrc/main/http/cliTypeHelpers.ts',
      diff: [
        'diff --git a/src/main/http/cliTypeHelpers.ts b/src/main/http/cliTypeHelpers.ts',
        '+++ b/src/main/http/cliTypeHelpers.ts',
        '+export function extractCliType() {}',
      ].join('\n'),
      config: emptyConfigCAC,
    });

    expect(findings).toHaveLength(2);
    expect(findings.map((finding) => finding.type)).toEqual(['filename', 'marker']);
  });
});
