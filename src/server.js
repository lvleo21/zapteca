import { createApp } from './app.js';
import { AppConfig } from './config/AppConfig.js';
import { Container } from './container.js';

/**
 * Ponto de entrada: lê a configuração, monta as dependências, abre a
 * porta e trata o encerramento gracioso.
 */
const config = AppConfig.fromEnv(process.env);
const container = new Container(config).start();
const { logger } = container;
const app = createApp(container);

const server = app.listen(config.port, config.host, () => {
  const { port } = server.address();
  logger.info(`Servidor pronto em http://${config.host}:${port} (dados: ${config.dataDir})`);
});

server.on('error', (error) => {
  logger.error(`Não foi possível iniciar o servidor: ${error.message}`);
  container.dispose();
  process.exitCode = 1;
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} recebido, encerrando…`);

  container.dispose();
  server.close(() => process.exit(0));
  server.closeIdleConnections?.();
  // Não espera para sempre por conexões presas (ex.: streams de vídeo).
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => logger.error('Promise rejeitada sem tratamento', reason));
