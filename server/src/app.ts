import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyMultipart from '@fastify/multipart';
import type { Config } from './config.ts';
import { registerProblemHandlers } from './shared/http/problem.ts';
import { composeHandlers, fileAdapters, type Adapters } from './composition-root.ts';
import { registerStandardsRoutes } from './standards/http/routes.ts';
import { registerContractsRoutes } from './contracts/http/routes.ts';
import { registerDeliveryRoutes } from './delivery/http/routes.ts';

export async function buildApp(
  config: Config,
  adapters: Adapters = fileAdapters(config),
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    requestIdHeader: 'x-correlation-id',
    genReqId: () => randomUUID(),
    connectionTimeout: 30_000,
    requestTimeout: 30_000,
  });

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-correlation-id', request.id);
  });

  registerProblemHandlers(app);
  await app.register(fastifyMultipart, {
    limits: { fileSize: 10 * 1024 * 1024, files: 10, fields: 20, fieldSize: 100_000 },
  });

  app.get('/api/health', async () => ({ status: 'ok' }));
  const handlers = composeHandlers(adapters);
  registerStandardsRoutes(app, handlers.standards);
  registerContractsRoutes(app, handlers.contracts);
  registerDeliveryRoutes(app, handlers.delivery);

  if (config.WEB_DIST) {
    const root = resolve(config.WEB_DIST);
    if (existsSync(root)) {
      await app.register(fastifyStatic, { root });
      app.setNotFoundHandler((request, reply) =>
        request.url.startsWith('/api/') ? reply.code(404).send() : reply.sendFile('index.html'),
      );
    }
  }
  return app;
}
