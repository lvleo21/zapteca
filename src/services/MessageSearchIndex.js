import { SEARCHABLE_KINDS } from '#shared/constants.js';
import { findAll, fold } from '#shared/text/fold.js';
import { TextFormatter } from '#shared/text/TextFormatter.js';

/**
 * @typedef {Object} SearchOccurrence
 * @property {number} messageIndex
 * @property {string} messageId
 * @property {number} nth ordem da ocorrência dentro da mensagem
 */

/**
 * @typedef {Object} MessageHit
 * @property {import('../domain/Message.js').Message} message
 * @property {string} plainText texto visível da mensagem
 * @property {number} count ocorrências do termo na mensagem
 */

/**
 * Índice de busca de uma conversa: texto visível (sem marcadores de
 * formatação) de cada mensagem, já dobrado (sem acentos/maiúsculas).
 */
export class MessageSearchIndex {
  /** @param {import('../domain/Chat.js').Chat} chat */
  constructor(chat) {
    this.entries = chat.messages
      .filter((message) => SEARCHABLE_KINDS.includes(message.kind) && message.hasText)
      .map((message) => {
        const plainText = TextFormatter.toPlainText(message.text);
        return { message, plainText, folded: fold(plainText) };
      });
  }

  /**
   * Cada ocorrência do termo, para navegar dentro da conversa.
   * @param {string} foldedQuery termo já dobrado
   * @returns {SearchOccurrence[]} em ordem cronológica
   */
  search(foldedQuery) {
    const occurrences = [];
    for (const hit of this.searchMessages(foldedQuery)) {
      for (let nth = 0; nth < hit.count; nth += 1) occurrences.push({ messageIndex: hit.message.index, messageId: hit.message.id, nth });
    }
    return occurrences;
  }

  /**
   * Mensagens que contêm o termo, para a busca global.
   * @param {string} foldedQuery termo já dobrado
   * @returns {MessageHit[]} em ordem cronológica
   */
  searchMessages(foldedQuery) {
    const hits = [];
    for (const { message, plainText, folded } of this.entries) {
      const count = findAll(folded, foldedQuery).length;
      if (count) hits.push({ message, plainText, count });
    }
    return hits;
  }
}
