import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Raiz do projeto (pasta que contém src/, public/, shared/ e data/). */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const LOG_LEVELS = ['silent', 'error', 'warn', 'info', 'debug'];

/** Pasta do pacote da fonte Michroma (servida em /vendor/michroma). */
const MICHROMA_DIR = path.dirname(createRequire(import.meta.url).resolve('@fontsource/michroma/index.css'));

/**
 * Configuração da aplicação, lida das variáveis de ambiente e validada
 * uma única vez na inicialização.
 */
export class AppConfig {
  /**
   * @param {Object} values
   */
  constructor(values) {
    Object.assign(this, values);
    Object.freeze(this);
  }

  /**
   * @param {NodeJS.ProcessEnv} env
   * @param {{rootDir?: string}} [options]
   * @returns {AppConfig}
   */
  static fromEnv(env = process.env, { rootDir = PROJECT_ROOT } = {}) {
    const resolve = (value, fallback) => path.resolve(rootDir, value || fallback);
    const nodeEnv = env.NODE_ENV || 'development';

    return new AppConfig({
      env: nodeEnv,
      isProduction: nodeEnv === 'production',
      host: env.HOST || '127.0.0.1',
      port: AppConfig.#integer(env.PORT, { name: 'PORT', fallback: 3000, min: 0, max: 65535 }),
      logLevel: AppConfig.#oneOf(env.LOG_LEVEL, { name: 'LOG_LEVEL', fallback: nodeEnv === 'test' ? 'silent' : 'info', options: LOG_LEVELS }),

      dataDir: resolve(env.DATA_DIR, 'data'),
      publicDir: path.join(rootDir, 'public'),
      sharedDir: path.join(rootDir, 'shared'),
      fontsDir: MICHROMA_DIR,
      watchData: AppConfig.#boolean(env.WATCH_DATA, { fallback: nodeEnv !== 'test' }),

      /** Quem exportou as conversas. Vazio = detectar automaticamente. */
      ownerName: env.OWNER_NAME?.trim() || null,
      pageSize: AppConfig.#integer(env.PAGE_SIZE, { name: 'PAGE_SIZE', fallback: 150, min: 1, max: 1000 }),
      maxPageSize: AppConfig.#integer(env.MAX_PAGE_SIZE, { name: 'MAX_PAGE_SIZE', fallback: 5000, min: 1, max: 100000 }),
      searchMinLength: AppConfig.#integer(env.SEARCH_MIN_LENGTH, { name: 'SEARCH_MIN_LENGTH', fallback: 2, min: 1, max: 50 }),
      searchMaxLength: AppConfig.#integer(env.SEARCH_MAX_LENGTH, { name: 'SEARCH_MAX_LENGTH', fallback: 200, min: 1, max: 1000 }),
      searchPageSize: AppConfig.#integer(env.SEARCH_PAGE_SIZE, { name: 'SEARCH_PAGE_SIZE', fallback: 50, min: 1, max: 200 }),
      mediaMaxAge: env.MEDIA_MAX_AGE || '1d',
      importMaxFileMb: AppConfig.#integer(env.IMPORT_MAX_FILE_MB, { name: 'IMPORT_MAX_FILE_MB', fallback: 1024, min: 1, max: 16384 }),
      importMaxFiles: AppConfig.#integer(env.IMPORT_MAX_FILES, { name: 'IMPORT_MAX_FILES', fallback: 50000, min: 1, max: 500000 }),
    });
  }

  static #integer(raw, { name, fallback, min, max }) {
    if (raw === undefined || raw === '') return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`Configuração inválida: ${name}="${raw}" (esperado inteiro entre ${min} e ${max}).`);
    }
    return value;
  }

  static #boolean(raw, { fallback }) {
    if (raw === undefined || raw === '') return fallback;
    return ['1', 'true', 'yes', 'on'].includes(String(raw).toLowerCase());
  }

  static #oneOf(raw, { name, fallback, options }) {
    if (!raw) return fallback;
    if (!options.includes(raw)) throw new Error(`Configuração inválida: ${name}="${raw}" (opções: ${options.join(', ')}).`);
    return raw;
  }
}
