import { MessageKind } from '#shared/constants.js';
import { Attachment } from '../domain/Attachment.js';
import { Chat } from '../domain/Chat.js';
import { Message } from '../domain/Message.js';

/**
 * Converte o .txt exportado pelo WhatsApp (formato em inglês) em um Chat:
 *
 *   4/11/25, 22:29 - Maria: IMG-20250411-WA0136.jpg (file attached)
 *   legenda opcional, podendo ter várias linhas
 *   4/12/25, 08:12 - João: texto da mensagem
 *   9/4/25, 09:30 - Your security code with Maria changed. ...
 */
const HEADER = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4}), (\d{1,2}):(\d{2}) - (.*)$/;
const SENDER = /^([^:\n]+):(?: ([\s\S]*))?$/;
const ATTACHMENT = /^(\S+\.[A-Za-z0-9]+) \(file attached\)$/;

const EDITED_MARK = '<This message was edited>';
const MEDIA_OMITTED = '<Media omitted>';
const DELETED_BY_OTHER = 'This message was deleted';
const DELETED_BY_OWNER = 'You deleted this message';

export class WhatsAppParser {
  /** @param {{translator: import('./SystemMessageTranslator.js').SystemMessageTranslator}} deps */
  constructor({ translator }) {
    this.translator = translator;
  }

  /**
   * @param {{id: string, title: string, folderPath: string, text: string}} source
   * @param {{ownerName?: string|null}} [options] quem exportou (mensagens "enviadas"); null se desconhecido
   * @returns {Chat}
   */
  parse({ id, title, folderPath, text }, { ownerName = null } = {}) {
    const messages = this.#splitEntries(text).map((entry, index) => this.#toMessage(entry, index, `${id}-${index}`, ownerName));
    return new Chat({ id, title, folderPath, messages });
  }

  /** Agrupa as linhas em entradas (cabeçalho + linhas de continuação). */
  #splitEntries(text) {
    const entries = [];
    let current = null;

    for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
      const match = HEADER.exec(line);
      if (match) {
        current = { date: WhatsAppParser.#toDate(match), body: match[6] };
        entries.push(current);
      } else if (current) {
        current.body += `\n${line}`;
      }
    }

    for (const entry of entries) entry.body = entry.body.replace(/\s+$/, '');
    return entries;
  }

  static #toDate([, month, day, year, hours, minutes]) {
    const fullYear = year.length === 2 ? 2000 + Number(year) : Number(year);
    return new Date(fullYear, Number(month) - 1, Number(day), Number(hours), Number(minutes));
  }

  #toMessage({ date, body }, index, id, ownerName) {
    const senderMatch = SENDER.exec(body);
    if (!senderMatch) {
      return new Message({ id, index, date, sender: null, kind: MessageKind.SYSTEM, text: this.translator.translate(body) });
    }

    const sender = senderMatch[1];
    let content = senderMatch[2] || '';
    const isEdited = content.endsWith(EDITED_MARK);
    if (isEdited) content = content.slice(0, -EDITED_MARK.length).trimEnd();

    const base = { id, index, date, sender, isEdited, isOwn: ownerName !== null && sender === ownerName };

    if (content === DELETED_BY_OTHER || content === DELETED_BY_OWNER) {
      return new Message({ ...base, isOwn: base.isOwn || content === DELETED_BY_OWNER, kind: MessageKind.DELETED });
    }

    // Conteúdo vazio = visualização única, enquete etc. que não vêm na exportação.
    if (content === MEDIA_OMITTED || content === '') {
      return new Message({ ...base, kind: MessageKind.OMITTED });
    }

    const [firstLine, ...rest] = content.split('\n');
    const attachmentMatch = ATTACHMENT.exec(firstLine);
    if (attachmentMatch) {
      return new Message({
        ...base,
        kind: MessageKind.MEDIA,
        attachment: Attachment.fromFileName(attachmentMatch[1]),
        text: rest.join('\n').trim(),
      });
    }

    return new Message({ ...base, kind: MessageKind.TEXT, text: content });
  }
}
