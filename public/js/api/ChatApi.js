import { ChatSummary } from '../models/ChatSummary.js';
import { Message } from '../models/Message.js';
import { SearchHit } from '../models/SearchHit.js';

/**
 * Endpoints da API de conversas. Converte os DTOs em modelos do cliente.
 */
export class ChatApi {
  /** @param {import('./HttpClient.js').HttpClient} http */
  constructor(http) {
    this.http = http;
  }

  /** @returns {Promise<{pageSize: number, maxPageSize: number, search: {minLength: number, maxLength: number}}>} */
  async getSettings() {
    return (await this.http.get('/api/settings')).data;
  }

  /** @returns {Promise<ChatSummary[]>} */
  async listChats() {
    const { data } = await this.http.get('/api/chats');
    return data.map((dto) => ChatSummary.fromDto(dto));
  }

  /**
   * @param {string} chatId
   * @param {{before?: number, limit?: number, signal?: AbortSignal}} [options]
   * @returns {Promise<{messages: Message[], start: number, end: number, total: number, hasMore: boolean}>}
   */
  async getMessages(chatId, { before, limit, signal } = {}) {
    const { data, meta } = await this.http.get(`/api/chats/${encodeURIComponent(chatId)}/messages`, { query: { before, limit }, signal });
    return { messages: data.map((dto) => Message.fromDto(dto)), ...meta };
  }

  /** @returns {Promise<Message[]>} fotos e vídeos em ordem cronológica */
  async getGallery(chatId) {
    const { data } = await this.http.get(`/api/chats/${encodeURIComponent(chatId)}/media`);
    return data.map((dto) => Message.fromDto(dto));
  }

  /**
   * @param {string} chatId
   * @param {string} query termo como digitado
   * @param {{signal?: AbortSignal}} [options]
   * @returns {Promise<{query: string, occurrences: Array<{messageIndex: number, messageId: string, nth: number}>, messageIds: Set<string>}>}
   */
  async search(chatId, query, { signal } = {}) {
    const { data } = await this.http.get(`/api/chats/${encodeURIComponent(chatId)}/search`, { query: { q: query }, signal });
    return { query: data.query, occurrences: data.occurrences, messageIds: new Set(data.messageIds) };
  }

  /**
   * Importa a pasta de uma exportação para data/ no servidor.
   * @param {{folderName: string, files: File[]}} selection
   * @param {{onProgress?: (fraction: number) => void, signal?: AbortSignal}} [options]
   * @returns {Promise<ChatSummary>} a conversa importada
   */
  async importChat({ folderName, files }, options = {}) {
    const form = new FormData();
    form.append('folderName', folderName);
    for (const file of files) form.append('files', file, file.name);
    const { data } = await this.http.upload('/api/imports', form, options);
    return ChatSummary.fromDto(data);
  }

  /**
   * Busca em todas as conversas, da mensagem mais recente para a mais antiga.
   * @param {string} query termo como digitado
   * @param {{offset?: number, signal?: AbortSignal}} [options]
   * @returns {Promise<{query: string, results: SearchHit[], total: number, occurrences: number, chats: number, hasMore: boolean}>}
   */
  async searchAll(query, { offset, signal } = {}) {
    const { data, meta } = await this.http.get('/api/search', { query: { q: query, offset }, signal });
    return { query: data.query, results: data.results.map((dto) => SearchHit.fromDto(dto)), ...meta };
  }
}
