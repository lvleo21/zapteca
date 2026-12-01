import fs from 'node:fs/promises';

/**
 * Decide quem é o dono das conversas: o nome configurado (OWNER_NAME), se
 * houver; senão, o detectado nas exportações. A detecção lê todas as
 * conversas, então o resultado fica em cache por lista de fontes (o
 * repositório gera uma lista nova a cada reescaneamento de data/).
 */
export class OwnerResolver {
  /**
   * @param {Object} deps
   * @param {string|null} deps.configuredOwner
   * @param {import('../parsing/OwnerDetector.js').OwnerDetector} deps.detector
   * @param {import('../core/Logger.js').Logger} deps.logger
   */
  constructor({ configuredOwner, detector, logger }) {
    this.configuredOwner = configuredOwner;
    this.detector = detector;
    this.logger = logger;
    /** @type {WeakMap<object, Promise<string|null>>} */
    this.cache = new WeakMap();
  }

  /**
   * @param {import('../infrastructure/ChatSourceScanner.js').ChatSource[]} sources
   * @returns {Promise<string|null>}
   */
  resolve(sources) {
    if (this.configuredOwner) return Promise.resolve(this.configuredOwner);
    if (!this.cache.has(sources)) this.cache.set(sources, this.#detect(sources));
    return this.cache.get(sources);
  }

  async #detect(sources) {
    const chats = await Promise.all(
      sources.map(async ({ title, textPath }) => ({ title, text: await fs.readFile(textPath, 'utf8').catch(() => '') })),
    );
    const owner = this.detector.detect(chats);
    if (owner) this.logger.info(`Dono das conversas detectado automaticamente (${chats.length} conversa(s)).`);
    else if (sources.length) this.logger.warn('Não foi possível detectar quem exportou as conversas; defina OWNER_NAME para alinhar suas mensagens à direita.');
    return owner;
  }
}
