/**
 * HTTP Route Registration Orchestrator.
 *
 * Registers all domain-specific route handlers on a Fastify instance.
 * Each route file mirrors the corresponding IPC handler.
 */

import { createLogger } from '@shared/utils/logger';

import { registerConfigRoutes } from './config';
import { registerEventRoutes } from './events';
import { registerMemoryRoutes } from './memory';
import { registerNotificationRoutes } from './notifications';
import { registerProjectRoutes } from './projects';
import { registerSearchRoutes } from './search';
import { registerSessionRoutes } from './sessions';
// region CAC local session statistics
import { registerStatsRoutes } from './stats-cac';
// endregion CAC
import { registerSshRoutes } from './ssh';
import { registerSubagentRoutes } from './subagents';
import { registerUpdaterRoutes } from './updater';
import { registerUtilityRoutes } from './utility';
import { registerValidationRoutes } from './validation';
// region CAC web access HTTP API parity
import { registerWebSupportRoutes } from './webSupport-cac';
// endregion CAC

import type {
  ChunkBuilder,
  DataCache,
  MemoryReader,
  ProjectScanner,
  SessionParser,
  // region CAC local session statistics
  SessionStatsService,
  // endregion CAC
  SubagentResolver,
  UpdaterService,
} from '../services';
// region CAC web access HTTP API parity
import type { ServiceContext, ServiceContextRegistry } from '../services';
// endregion CAC
import type { SshConnectionManager } from '../services/infrastructure/SshConnectionManager';
import type { FastifyInstance } from 'fastify';

const logger = createLogger('HTTP:routes');

export interface HttpServices {
  // region CAC web access HTTP API parity
  contextRegistry: ServiceContextRegistry;
  // endregion CAC
  projectScanner: ProjectScanner;
  sessionParser: SessionParser;
  // region CAC local session statistics
  sessionStatsService: SessionStatsService;
  // endregion CAC
  subagentResolver: SubagentResolver;
  chunkBuilder: ChunkBuilder;
  dataCache: DataCache;
  memoryReader: MemoryReader;
  updaterService: UpdaterService;
  sshConnectionManager: SshConnectionManager;
}

export function registerHttpRoutes(
  app: FastifyInstance,
  services: HttpServices,
  sshModeSwitchCallback: (mode: 'local' | 'ssh') => Promise<void>,
  // region CAC web access HTTP API parity
  contextRewireCallback: (context: ServiceContext) => void = () => {}
  // endregion CAC
): void {
  // region CAC web access HTTP API parity
  registerWebSupportRoutes(app, services, contextRewireCallback);
  // endregion CAC
  registerProjectRoutes(app, services);
  registerSessionRoutes(app, services);
  // region CAC local session statistics
  registerStatsRoutes(app, services);
  // endregion CAC
  registerSearchRoutes(app, services);
  registerSubagentRoutes(app, services);
  registerNotificationRoutes(app);
  registerConfigRoutes(app);
  registerValidationRoutes(app);
  registerUtilityRoutes(app);
  registerSshRoutes(app, services.sshConnectionManager, sshModeSwitchCallback);
  registerUpdaterRoutes(app, services);
  registerMemoryRoutes(app, services);
  registerEventRoutes(app);

  logger.info('All HTTP routes registered');
}
