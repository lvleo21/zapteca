import { fold } from '#shared/text/fold.js';
import { ValidationError } from '../core/errors.js';
import { MessageSearchIndex } from './MessageSearchIndex.js';

/**
 * @typedef {Object} GlobalSearchHit
 * @property {import('../domain/Chat.js').Chat} chat
 * @property {import('../domain/Message.js').Message} message
 * @property {number} count ocorrências do termo na mensagem
 * @property {string} snippet trecho em volta da primeira ocorrência
 */

/**
 * Busca de texto em uma conversa ou em todas.
 */
export class SearchService {
  /**
   * @param {Object} deps
   * @param {import('./ChatService.js').ChatService} deps.chatService
   * @param {import('./SnippetBuilder.js').SnippetBuilder} deps.snippetBuilder
   * @param {number} deps.minLength
   * @param {number} deps.maxLength
   */
  constructor({ chatService, snippetBuilder, minLength, maxLength }) {
    this.chatService = chatService;
    this.snippetBuilder = snippetBuilder;
    this.minLength = minLength;
    this.maxLength = maxLength;
    /** Um índice por instância de Chat; some junto quando a conversa é reprocessada. */
    this.indexes = new WeakMap();
  }

  /**
   * Ocorrências do termo dentro de uma conversa.
   * @param {string} chatId
   * @param {string} rawQuery termo como digitado
   * @throws {ValidationError} termo curto/longo demais
   */
  async search(chatId, rawQuery) {
    const query = this.#normalize(rawQuery);
    const chat = await this.chatService.getChat(chatId);
    return { chat, query, occurrences: this.#indexFor(chat).search(query) };
  }

  /**
   * Mensagens de todas as conversas que contêm o termo, da mais recente
   * para a mais antiga, paginadas.
   *
   * @param {string} rawQuery termo como digitado
   * @param {{offset: number, limit: number}} page
   * @returns {Promise<{query: string, hits: GlobalSearchHit[], total: number, occurrences: number, chatCount: number}>}
   * @throws {ValidationError} termo curto/longo demais
   */
  async searchAll(rawQuery, { offset, limit }) {
    const query = this.#normalize(rawQuery);
    const chats = await this.chatService.listChats();

    const matches = [];
    let occurrences = 0;
    const chatIds = new Set();

    for (const chat of chats) {
      for (const hit of this.#indexFor(chat).searchMessages(query)) {
        matches.push({ chat, ...hit });
        occurrences += hit.count;
        chatIds.add(chat.id);
      }
    }

    matches.sort((a, b) => b.message.date - a.message.date || b.message.index - a.message.index);

    const hits = matches.slice(offset, offset + limit).map(({ chat, message, count, plainText }) => ({
      chat,
      message,
      count,
      snippet: this.snippetBuilder.build(plainText, query),
    }));

    return { query, hits, total: matches.length, occurrences, chatCount: chatIds.size };
  }

  /**
   * Processa todas as conversas e monta seus índices, para que a
   * primeira busca não pague esse custo.
   * @returns {Promise<number>} quantidade de conversas indexadas
   */
  async warmUp() {
    const chats = await this.chatService.listChats();
    for (const chat of chats) this.#indexFor(chat);
    return chats.length;
  }

  #normalize(rawQuery) {
    const query = fold(rawQuery.trim());
    if (query.length < this.minLength || query.length > this.maxLength) {
      throw new ValidationError(`O termo de busca deve ter entre ${this.minLength} e ${this.maxLength} caracteres.`);
    }
    return query;
  }

  #indexFor(chat) {
    if (!this.indexes.has(chat)) this.indexes.set(chat, new MessageSearchIndex(chat));
    return this.indexes.get(chat);
  }
}
