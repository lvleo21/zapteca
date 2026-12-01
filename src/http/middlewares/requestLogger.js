/**
 * Registra método, URL, status e duração de cada requisição.
 * Chamadas à API vão em "info"; arquivos estáticos e mídia em "debug".
 *
 * @param {import('../../core/Logger.js').Logger} logger
 * @returns {import('express').RequestHandler}
 */
export function requestLogger(logger) {
  return (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const line = `${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`;
      if (req.originalUrl.startsWith('/api/')) logger.info(line);
      else logger.debug(line);
    });
    next();
  };
}
