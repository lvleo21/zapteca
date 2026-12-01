/**
 * Fachada de dados usada pelas views: delega à API e mantém em cache o
 * que não muda durante a sessão (galeria de cada conversa).
 */
export class ChatService {
  /** @param {import('../api/ChatApi.js').ChatApi} api */
  constructor(api) {
    this.api = api;
    /** @type {Map<string, Promise<import('../models/Message.js').Message[]>>} */
    this.galleries = new Map();
  }

  getSettings() {
    return this.api.getSettings();
  }

  listChats() {
    return this.api.listChats();
  }

  getMessages(chatId, options) {
    return this.api.getMessages(chatId, options);
  }

  search(chatId, query, options) {
    return this.api.search(chatId, query, options);
  }

  importChat(selection, options) {
    return this.api.importChat(selection, options);
  }

  searchAll(query, options) {
    return this.api.searchAll(query, options);
  }

  /** Galeria da conversa, buscada uma vez por sessão. */
  getGallery(chatId) {
    if (!this.galleries.has(chatId)) {
      const promise = this.api.getGallery(chatId).catch((error) => {
        this.galleries.delete(chatId); // permite tentar de novo
        throw error;
      });
      this.galleries.set(chatId, promise);
    }
    return this.galleries.get(chatId);
  }
}
