import { ValidationError } from '../../core/errors.js';

/**
 * Leitura e validação de parâmetros de query string.
 * Lança ValidationError (HTTP 400) com o nome do parâmetro inválido.
 */
export class QueryParams {
  /**
   * @param {unknown} raw
   * @param {{name: string, min?: number, max?: number, defaultValue?: number}} rules
   * @returns {number|undefined}
   */
  static integer(raw, { name, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER, defaultValue }) {
    if (raw === undefined || raw === '') return defaultValue;
    const value = typeof raw === 'string' && /^-?\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new ValidationError(`Parâmetro "${name}" deve ser um inteiro entre ${min} e ${max}.`, { details: { param: name } });
    }
    return value;
  }

  /**
   * @param {unknown} raw
   * @param {{name: string, required?: boolean}} rules
   * @returns {string}
   */
  static string(raw, { name, required = false }) {
    if (raw === undefined || raw === '') {
      if (required) throw new ValidationError(`Parâmetro "${name}" é obrigatório.`, { details: { param: name } });
      return '';
    }
    if (typeof raw !== 'string') {
      throw new ValidationError(`Parâmetro "${name}" deve ser informado uma única vez.`, { details: { param: name } });
    }
    return raw;
  }
}
