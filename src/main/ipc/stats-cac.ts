import type { SessionStatsFilters, SessionStatsResponse } from '@shared/types';
import { createLogger } from '@shared/utils/logger';
import type { IpcMain, IpcMainInvokeEvent } from 'electron';

import type { ServiceContextRegistry } from '../services';

const logger = createLogger('IPC:stats');

let registry: ServiceContextRegistry;

export function initializeStatsHandlers(contextRegistry: ServiceContextRegistry): void {
  registry = contextRegistry;
}

export function registerStatsHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('stats:get-session-stats', handleGetSessionStats);
  logger.info('Stats handlers registered');
}

export function removeStatsHandlers(ipcMain: IpcMain): void {
  ipcMain.removeHandler('stats:get-session-stats');
  logger.info('Stats handlers removed');
}

async function handleGetSessionStats(
  _event: IpcMainInvokeEvent,
  filters: Partial<SessionStatsFilters>
): Promise<SessionStatsResponse | null> {
  try {
    const { sessionStatsService } = registry.getActive();
    return await sessionStatsService.getStats(filters);
  } catch (error) {
    logger.error('Error in stats:get-session-stats:', error);
    return null;
  }
}
