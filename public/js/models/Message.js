import { MessageKind } from '/shared/constants.js';

/**
 * Mensagem como recebida da API, pronta para renderizar.
 */
export class Message {
  /**
   * @param {Object} props
   * @param {string} props.id
   * @param {number} props.index posição na conversa
   * @param {Date} props.date
   * @param {string|null} props.sender
   * @param {boolean} props.isOwn
   * @param {string} props.kind
   * @param {string} props.text
   * @param {boolean} props.isEdited
   * @param {{type: string, fileName: string, url: string}|null} props.attachment
   * @param {boolean} props.startsDay primeira mensagem do dia
   * @param {boolean} props.continuesGroup mesmo remetente/dia da anterior
   */
  constructor(props) {
    Object.assign(this, props);
    Object.freeze(this);
  }

  /** @param {Object} dto item retornado pela API */
  static fromDto(dto) {
    return new Message({
      ...dto,
      date: new Date(dto.date),
      attachment: dto.attachment ? Object.freeze({ ...dto.attachment }) : null,
    });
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
}
