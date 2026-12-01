import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import { MEDIA_BASE_PATH } from './container.js';
import { errorHandler } from './http/middlewares/errorHandler.js';
import { notFoundHandler } from './http/middlewares/notFoundHandler.js';
import { requestLogger } from './http/middlewares/requestLogger.js';
import { createApiRouter, createMediaRouter } from './http/routes/index.js';

/**
 * Monta a aplicação Express (sem abrir porta), o que permite testá-la
 * com supertest.
 *
 * @param {import('./container.js').Container} container
 * @returns {import('express').Express}
 */
export function createApp(container) {
  const { config, logger, controllers } = container;
  const app = express();

  app.disable('x-powered-by');
  app.set('etag', 'strong');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Servimos em http://localhost; sem isso o navegador tentaria https.
          upgradeInsecureRequests: null,
          mediaSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
        },
      },
    }),
  );
  app.use(compression());
  app.use(requestLogger(logger));

  // API e mídia
  app.use(
    '/api',
    createApiRouter(controllers, { importService: container.importService, maxFileMb: config.importMaxFileMb, maxFiles: config.importMaxFiles }),
  );
  app.use(MEDIA_BASE_PATH, createMediaRouter(controllers));

  // Frontend: código compartilhado e arquivos estáticos
  const staticOptions = { maxAge: config.isProduction ? '1h' : 0, index: 'index.html' };
  app.use('/shared', express.static(config.sharedDir, staticOptions));
  app.use('/vendor/michroma', express.static(config.fontsDir, { maxAge: '30d', immutable: true, index: false }));
  app.use(express.static(config.publicDir, staticOptions));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));

  return app;
}
