import { MessageKind } from '#shared/constants.js';
import { isSameDay } from './dates.js';

/**
 * Uma mensagem do histórico (imutável).
 */
export class Message {
  /**
   * @param {Object} props
   * @param {string} props.id
   * @param {number} props.index posição na conversa (0 = mais antiga)
   * @param {Date} props.date
   * @param {string|null} props.sender null para mensagens do sistema
   * @param {string} [props.text] texto ou legenda
   * @param {boolean} [props.isOwn] enviada pelo dono da exportação
   * @param {string} [props.kind]
   * @param {boolean} [props.isEdited]
   * @param {import('./Attachment.js').Attachment|null} [props.attachment]
   */
  constructor({ id, index, date, sender, text = '', isOwn = false, kind = MessageKind.TEXT, isEdited = false, attachment = null }) {
    this.id = id;
    this.index = index;
    this.date = date;
    this.sender = sender;
    this.text = text;
    this.isOwn = isOwn;
    this.kind = kind;
    this.isEdited = isEdited;
    this.attachment = attachment;
    Object.freeze(this);
  }

  get isSystem() {
    return this.kind === MessageKind.SYSTEM;
  }

  get hasText() {
    return this.text.trim().length > 0;
  }

  get firstLine() {
    return this.text.split('\n')[0];
  }

  /** Começa um novo dia em relação à mensagem anterior. */
  startsDayAfter(previous) {
    return !previous || !isSameDay(previous.date, this.date);
  }

  /** Continua o "grupo" visual da anterior (mesmo remetente, mesmo dia). */
  continues(previous) {
    return Boolean(previous) && !previous.isSystem && !this.isSystem && previous.sender === this.sender && isSameDay(previous.date, this.date);
  }

  /** Texto curto exibido na lista de conversas. */
  get preview() {
    switch (this.kind) {
      case MessageKind.DELETED:
        return this.isOwn ? '🚫 Você apagou esta mensagem' : '🚫 Mensagem apagada';
      case MessageKind.OMITTED:
        return '📎 Conteúdo não incluído';
      case MessageKind.MEDIA:
        return this.hasText ? `${this.attachment.icon} ${this.firstLine}` : this.attachment.previewLabel;
      default:
        return this.firstLine;
    }
  }
}
