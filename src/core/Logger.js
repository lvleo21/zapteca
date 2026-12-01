const LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };

/**
 * Logger mínimo com níveis. Injetado nas classes que precisam registrar
 * eventos, o que facilita silenciá-lo nos testes.
 */
export class Logger {
  /**
   * @param {{level?: keyof LEVELS, sink?: Pick<Console, 'error'|'warn'|'info'|'debug'>}} [options]
   */
  constructor({ level = 'info', sink = console } = {}) {
    this.threshold = LEVELS[level] ?? LEVELS.info;
    this.sink = sink;
  }

  error(message, meta) {
    this.#write('error', message, meta);
  }

  warn(message, meta) {
    this.#write('warn', message, meta);
  }

  info(message, meta) {
    this.#write('info', message, meta);
  }

  debug(message, meta) {
    this.#write('debug', message, meta);
  }

  #write(level, message, meta) {
    if (LEVELS[level] > this.threshold) return;
    const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} ${message}`;
    if (meta === undefined) this.sink[level](line);
    else this.sink[level](line, meta);
  }
}
