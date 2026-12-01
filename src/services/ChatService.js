import { NotFoundError } from '../core/errors.js';

/**
 * Casos de uso de leitura das conversas.
 */
export class ChatService {
  /**
   * @param {Object} deps
   * @param {import('../repositories/ChatRepository.js').ChatRepository} deps.chatRepository
   * @param {number} deps.defaultPageSize
   */
  constructor({ chatRepository, defaultPageSize }) {
    this.chatRepository = chatRepository;
    this.defaultPageSize = defaultPageSize;
  }

  /** Conversas ordenadas pela mensagem mais recente. */
  async listChats() {
    const chats = await this.chatRepository.findAll();
    return chats.sort((a, b) => (b.lastDate?.getTime() ?? 0) - (a.lastDate?.getTime() ?? 0));
  }

  /**
   * @param {string} id
   * @throws {NotFoundError}
   */
  async getChat(id) {
    const chat = await this.chatRepository.findById(id);
    if (!chat) throw new NotFoundError(`Conversa "${id}" não encontrada.`);
    return chat;
  }

  /**
   * Página de mensagens terminando (exclusive) em `before`.
   * Sem `before`, retorna as mais recentes.
   *
   * @param {string} id
   * @param {{before?: number, limit?: number}} [options]
   */
  async getMessagesPage(id, { before, limit = this.defaultPageSize } = {}) {
    const chat = await this.getChat(id);
    const end = Math.min(before ?? chat.size, chat.size);
    const start = Math.max(0, end - limit);
    return { chat, start, end, messages: chat.messages.slice(start, end) };
  }

  /** Fotos e vídeos da conversa, em ordem cronológica. */
  async getGallery(id) {
    const chat = await this.getChat(id);
    return { chat, messages: chat.galleryMessages };
  }
}
