import { toLocalIsoString } from '../../domain/dates.js';

/**
 * Converte objetos de domínio nos DTOs JSON da API. É o único lugar que
 * conhece o formato de resposta e as URLs de mídia.
 */
export class ChatPresenter {
  /** @param {{mediaBasePath: string}} options ex.: "/media" */
  constructor({ mediaBasePath }) {
    this.mediaBasePath = mediaBasePath;
  }

  /** @param {import('../../domain/Chat.js').Chat} chat */
  summary(chat) {
    const last = chat.lastMessage;
    return {
      id: chat.id,
      title: chat.title,
      messageCount: chat.size,
      firstDate: chat.firstDate ? toLocalIsoString(chat.firstDate) : null,
      lastMessage: last ? { preview: last.preview, isOwn: last.isOwn, date: toLocalIsoString(last.date) } : null,
      media: chat.mediaCounts,
    };
  }

  /**
   * @param {import('../../domain/Message.js').Message} message
   * @param {import('../../domain/Chat.js').Chat} chat
   */
  message(message, chat) {
    const previous = chat.previousOf(message.index);
    return {
      id: message.id,
      index: message.index,
      date: toLocalIsoString(message.date),
      sender: message.sender,
      isOwn: message.isOwn,
      kind: message.kind,
      text: message.text,
      isEdited: message.isEdited,
      attachment: message.attachment
        ? { type: message.attachment.type, fileName: message.attachment.fileName, url: this.mediaUrl(chat.id, message.attachment.fileName) }
        : null,
      // Dicas de renderização: o cliente não precisa da mensagem anterior.
      startsDay: message.startsDayAfter(previous),
      continuesGroup: message.continues(previous),
    };
  }

  /** @param {import('../../domain/Message.js').Message[]} messages */
  messages(messages, chat) {
    return messages.map((message) => this.message(message, chat));
  }

  /**
   * Resultado da busca global.
   * @param {import('../../services/SearchService.js').GlobalSearchHit} hit
   */
  searchHit({ chat, message, count, snippet }) {
    return {
      chat: { id: chat.id, title: chat.title },
      message: {
        id: message.id,
        index: message.index,
        date: toLocalIsoString(message.date),
        sender: message.sender,
        isOwn: message.isOwn,
        attachmentType: message.attachment?.type ?? null,
      },
      occurrences: count,
      snippet,
    };
  }

  mediaUrl(chatId, fileName) {
    return `${this.mediaBasePath}/${encodeURIComponent(chatId)}/${encodeURIComponent(fileName)}`;
  }
}
