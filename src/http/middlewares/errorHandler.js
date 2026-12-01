import { AppError } from '../../core/errors.js';

/**
 * Converte qualquer erro em resposta JSON padronizada:
 *   { "error": { "code": "NOT_FOUND", "message": "...", "details"?: ... } }
 *
 * Erros inesperados viram 500 com mensagem genérica (detalhes só no log).
 *
 * @param {import('../../core/Logger.js').Logger} logger
 * @returns {import('express').ErrorRequestHandler}
 */
export function errorHandler(logger) {
  // Express identifica handlers de erro pela aridade 4, por isso `_next` fica na assinatura.
  return (error, req, res, _next) => {
    const normalized = normalize(error);

    if (normalized.status >= 500) logger.error(`${req.method} ${req.originalUrl} falhou`, error);
    else logger.debug(`${req.method} ${req.originalUrl} → ${normalized.status} ${normalized.code}`);

    if (res.headersSent) {
      res.destroy?.();
      return;
    }

    const body = { code: normalized.code, message: normalized.message };
    if (normalized.details !== undefined) body.details = normalized.details;
    res.status(normalized.status).json({ error: body });
  };
}

/** @returns {{status: number, code: string, message: string, details?: unknown}} */
function normalize(error) {
  if (error instanceof AppError) {
    return { status: error.status, code: error.code, message: error.message, details: error.details };
  }

  // Erros do próprio Express/send (ex.: arquivo inexistente, JSON inválido).
  const status = Number(error?.status ?? error?.statusCode);
  if (status >= 400 && status < 500) {
    return { status, code: status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', message: status === 404 ? 'Recurso não encontrado.' : 'Requisição inválida.' };
  }

  return { status: 500, code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' };
}
