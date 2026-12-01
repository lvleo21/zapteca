import fs from 'node:fs/promises';

/**
 * Acesso às conversas com cache em memória.
 *
 * - A lista de fontes (pastas) é escaneada sob demanda e mantida até ser
 *   invalidada (pelo DirectoryWatcher, ao adicionar/remover pastas).
 * - Cada conversa é processada uma vez e reaproveitada enquanto o .txt
 *   não mudar (comparação por mtime a cada acesso).
 * - Carregamentos simultâneos da mesma conversa compartilham a promessa.
 * - Se o dono das conversas mudar (ex.: nova pasta muda a detecção), as
 *   conversas são reprocessadas.
 */
export class ChatRepository {
  /**
   * @param {Object} deps
   * @param {import('../infrastructure/ChatSourceScanner.js').ChatSourceScanner} deps.scanner
   * @param {import('../parsing/WhatsAppParser.js').WhatsAppParser} deps.parser
   * @param {import('./OwnerResolver.js').OwnerResolver} deps.ownerResolver
   * @param {import('../core/Logger.js').Logger} deps.logger
   */
  constructor({ scanner, parser, ownerResolver, logger }) {
    this.scanner = scanner;
    this.parser = parser;
    this.ownerResolver = ownerResolver;
    this.logger = logger;

    /** @type {Promise<import('../infrastructure/ChatSourceScanner.js').ChatSource[]>|null} */
    this.sourcesPromise = null;
    /** @type {Map<string, {mtimeMs: number, ownerName: string|null, promise: Promise<import('../domain/Chat.js').Chat>}>} */
    this.cache = new Map();
  }

  /** Descarta a lista de fontes; a próxima leitura escaneia de novo. */
  invalidate() {
    this.sourcesPromise = null;
  }

  async listSources() {
    this.sourcesPromise ??= this.scanner.scan().catch((error) => {
      this.sourcesPromise = null;
      throw error;
    });
    return this.sourcesPromise;
  }

  /** @returns {Promise<import('../domain/Chat.js').Chat[]>} */
  async findAll() {
    const sources = await this.listSources();
    const ownerName = await this.ownerResolver.resolve(sources);
    const chats = await Promise.all(sources.map((source) => this.#load(source, ownerName)));
    this.#evictMissing(sources);
    return chats.filter(Boolean);
  }

  /**
   * @param {string} id
   * @returns {Promise<import('../domain/Chat.js').Chat|null>}
   */
  async findById(id) {
    const sources = await this.listSources();
    const source = sources.find((item) => item.id === id);
    if (!source) return null;
    return this.#load(source, await this.ownerResolver.resolve(sources));
  }

  async #load(source, ownerName) {
    let stats;
    try {
      stats = await fs.stat(source.textPath);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      // A pasta sumiu entre o scan e a leitura.
      this.cache.delete(source.id);
      this.invalidate();
      return null;
    }

    const cached = this.cache.get(source.id);
    if (cached && cached.mtimeMs === stats.mtimeMs && cached.ownerName === ownerName) return cached.promise;

    const promise = this.#parse(source, ownerName).catch((error) => {
      this.cache.delete(source.id);
      throw error;
    });
    this.cache.set(source.id, { mtimeMs: stats.mtimeMs, ownerName, promise });
    return promise;
  }

  async #parse(source, ownerName) {
    const startedAt = performance.now();
    const text = await fs.readFile(source.textPath, 'utf8');
    const chat = this.parser.parse({ id: source.id, title: source.title, folderPath: source.folderPath, text }, { ownerName });
    this.logger.debug(`Conversa "${source.title}" processada: ${chat.size} mensagens em ${Math.round(performance.now() - startedAt)} ms`);
    return chat;
  }

  #evictMissing(sources) {
    const ids = new Set(sources.map((source) => source.id));
    for (const id of this.cache.keys()) if (!ids.has(id)) this.cache.delete(id);
  }
}
