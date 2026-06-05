import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const repoRootCAC = process.cwd();
const forkRepoCAC = 'Ricardo-cai531/claude-devtools';
const upstreamRepoCAC = 'matt1398/claude-devtools';

function readRepoFileCAC(relativePath: string): string {
  return fs.readFileSync(path.join(repoRootCAC, relativePath), 'utf8');
}

describe('project metadata branding', () => {
  it('uses fork-owned package metadata while describing CodeAgent support', () => {
    const packageJson = JSON.parse(readRepoFileCAC('package.json')) as {
      description?: string;
      author?: { email?: string };
      homepage?: string;
      repository?: { url?: string };
      bugs?: { url?: string };
    };

    expect(packageJson.description).toContain('Claude Code');
    expect(packageJson.description).toContain('CodeAgent');
    expect(packageJson.homepage).toBe(`https://github.com/${forkRepoCAC}`);
    expect(packageJson.repository?.url).toBe(`https://github.com/${forkRepoCAC}.git`);
    expect(packageJson.bugs?.url).toBe(`https://github.com/${forkRepoCAC}/issues`);
    expect(JSON.stringify(packageJson)).toContain('"owner":"Ricardo-cai531"');
    expect(JSON.stringify(packageJson)).toContain('"repo":"claude-devtools"');
    expect(JSON.stringify(packageJson.author)).not.toContain('matt1398');
  });

  it('keeps README upstream attribution but points current-project links to the fork', () => {
    const readme = readRepoFileCAC('README.md');

    expect(readme).toContain(`Based on <a href="https://github.com/${upstreamRepoCAC}">`);
    expect(readme).toContain(`CodeAgent-focused modification of [${upstreamRepoCAC}]`);
    expect(readme).toContain(`https://github.com/${forkRepoCAC}/releases/latest`);
    expect(readme).toContain(`https://github.com/${forkRepoCAC}/issues`);
    expect(readme).toContain(`https://github.com/${forkRepoCAC}/discussions`);
    expect(readme).toContain(`repos=${forkRepoCAC}&type=Date`);
    expect(readme).not.toContain(`https://github.com/${upstreamRepoCAC}/releases`);
    expect(readme).not.toContain(`https://github.com/${upstreamRepoCAC}/issues`);
    expect(readme).not.toContain(`https://github.com/${upstreamRepoCAC}/discussions`);
    expect(readme).not.toContain(`repos=${upstreamRepoCAC}`);
    expect(readme).not.toContain('claude-dev.tools');
  });

  it('does not keep upstream ownership in GitHub metadata or release workflow configuration', () => {
    const funding = readRepoFileCAC('.github/FUNDING.yml');
    const releaseWorkflow = readRepoFileCAC('.github/workflows/release.yml');
    const gitignore = readRepoFileCAC('.gitignore');

    expect(funding).toContain('github: Ricardo-cai531');
    expect(funding).not.toContain('matt1398');
    expect(releaseWorkflow).not.toContain('matt1398');
    expect(releaseWorkflow).not.toContain(`github.com/${upstreamRepoCAC}`);
    expect(gitignore).not.toContain('claude-dev.tools');
  });
});
