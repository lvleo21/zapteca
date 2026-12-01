import { NotFoundError } from '../../core/errors.js';

/**
 * Último handler antes do de erros: nenhuma rota atendeu.
 * @type {import('express').RequestHandler}
 */
export function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Rota ${req.method} ${req.originalUrl} não encontrada.`));
}
