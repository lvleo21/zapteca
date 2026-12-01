import { EventEmitter } from 'node:events';
import fs from 'node:fs';

/**
 * Observa um diretório (recursivamente) e emite "change" uma única vez
 * por rajada de alterações (debounce).
 *
 * @fires DirectoryWatcher#change
 */
export class DirectoryWatcher extends EventEmitter {
  /**
   * @param {{dir: string, debounceMs?: number, ignore?: (relativePath: string) => boolean, logger: import('../core/Logger.js').Logger}} options
   */
  constructor({ dir, debounceMs = 500, ignore = () => false, logger }) {
    super();
    this.dir = dir;
    this.debounceMs = debounceMs;
    this.ignore = ignore;
    this.logger = logger;
    this.watcher = null;
    this.timer = null;
  }

  start() {
    if (this.watcher) return this;
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      this.watcher = fs.watch(this.dir, { recursive: true }, (_event, file) => {
        if (!file || !this.ignore(String(file))) this.#schedule();
      });
      this.watcher.on('error', (error) => this.logger.warn(`Falha ao observar ${this.dir}: ${error.message}`));
      this.logger.debug(`Observando alterações em ${this.dir}`);
    } catch (error) {
      this.logger.warn(`Não foi possível observar ${this.dir}: ${error.message}`);
    }
    return this;
  }

  close() {
    clearTimeout(this.timer);
    this.watcher?.close();
    this.watcher = null;
  }

  #schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.emit('change'), this.debounceMs);
  }
}
