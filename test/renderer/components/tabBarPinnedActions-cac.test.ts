import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const tabBarSource = readFileSync(
  resolve(process.cwd(), 'src/renderer/components/layout/TabBar.tsx'),
  'utf8'
);

describe('TabBar pinned actions', () => {
  // region CAC pinned dashboard action
  it('uses an all-projects icon and title for the dashboard action', () => {
    expect(tabBarSource).toContain('FolderGit2');
    expect(tabBarSource).toContain('title="Open all projects"');
    expect(tabBarSource).toContain('onClick={openDashboard}');
    expect(tabBarSource).not.toContain('<Plus className="size-4" />');
  });

  it('keeps dashboard, statistics, notifications, and more actions in order', () => {
    const dashboardIndex = tabBarSource.indexOf('onClick={openDashboard}');
    const statisticsIndex = tabBarSource.indexOf('onClick={openStatisticsTab}');
    const notificationsIndex = tabBarSource.indexOf('onClick={openNotificationsTab}');
    const moreMenuIndex = tabBarSource.indexOf('<MoreMenu activeTab=');

    expect(dashboardIndex).toBeGreaterThan(-1);
    expect(statisticsIndex).toBeGreaterThan(dashboardIndex);
    expect(notificationsIndex).toBeGreaterThan(statisticsIndex);
    expect(moreMenuIndex).toBeGreaterThan(notificationsIndex);
  });

  it('keeps the statistics action wired to the statistics icon and action', () => {
    expect(tabBarSource).toContain('BarChart3');
    expect(tabBarSource).toContain('onClick={openStatisticsTab}');
    expect(tabBarSource).toContain('title="Open statistics"');
  });
  // endregion CAC
});
