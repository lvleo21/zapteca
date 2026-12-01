/**
 * Erros de aplicação com semântica HTTP. Qualquer camada pode lançá-los;
 * o middleware de erro os converte na resposta adequada.
 */
export class AppError extends Error {
  /**
   * @param {string} message mensagem segura para o cliente
   * @param {{status?: number, code?: string, details?: unknown, cause?: unknown}} [options]
   */
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', details, cause } = {}) {
    super(message, { cause });
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isClientError() {
    return this.status >= 400 && this.status < 500;
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Recurso não encontrado.', options = {}) {
    super(message, { status: 404, code: 'NOT_FOUND', ...options });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflito com um recurso existente.', options = {}) {
    super(message, { status: 409, code: 'CONFLICT', ...options });
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Parâmetros inválidos.', options = {}) {
    super(message, { status: 400, code: 'VALIDATION_ERROR', ...options });
  }
}
