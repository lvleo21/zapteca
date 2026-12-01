import { QueryParams } from '../validation/QueryParams.js';

/**
 * Endpoints de conversas (/api/chats).
 * Controllers só traduzem HTTP ↔ serviços; regras ficam nos serviços.
 */
export class ChatController {
  /**
   * @param {Object} deps
   * @param {import('../../services/ChatService.js').ChatService} deps.chatService
   * @param {import('../../services/SearchService.js').SearchService} deps.searchService
   * @param {import('../presenters/ChatPresenter.js').ChatPresenter} deps.presenter
   * @param {number} deps.maxPageSize
   */
  constructor({ chatService, searchService, presenter, maxPageSize }) {
    this.chatService = chatService;
    this.searchService = searchService;
    this.presenter = presenter;
    this.maxPageSize = maxPageSize;
  }

  /** GET /api/chats */
  async index(req, res) {
    const chats = await this.chatService.listChats();
    res.json({ data: chats.map((chat) => this.presenter.summary(chat)) });
  }

  /** GET /api/chats/:chatId */
  async show(req, res) {
    const chat = await this.chatService.getChat(req.params.chatId);
    res.json({ data: this.presenter.summary(chat) });
  }

  /** GET /api/chats/:chatId/messages?before=&limit= */
  async messages(req, res) {
    const before = QueryParams.integer(req.query.before, { name: 'before', min: 0 });
    const limit = QueryParams.integer(req.query.limit, { name: 'limit', min: 1, max: this.maxPageSize });

    const page = await this.chatService.getMessagesPage(req.params.chatId, { before, limit });
    res.json({
      data: this.presenter.messages(page.messages, page.chat),
      meta: { start: page.start, end: page.end, total: page.chat.size, hasMore: page.start > 0 },
    });
  }

  /** GET /api/chats/:chatId/media */
  async gallery(req, res) {
    const { chat, messages } = await this.chatService.getGallery(req.params.chatId);
    res.json({ data: this.presenter.messages(messages, chat), meta: { total: messages.length, ...chat.mediaCounts } });
  }

  /** GET /api/chats/:chatId/search?q= */
  async search(req, res) {
    const rawQuery = QueryParams.string(req.query.q, { name: 'q', required: true });
    const { query, occurrences } = await this.searchService.search(req.params.chatId, rawQuery);
    const messageIds = [...new Set(occurrences.map((occurrence) => occurrence.messageId))];
    res.json({ data: { query, occurrences, messageIds }, meta: { total: occurrences.length } });
  }
}
