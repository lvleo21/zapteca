import { fold } from '/shared/text/fold.js';

/**
 * Resumo de uma conversa (GET /api/chats), usado na lista lateral e no
 * cabeçalho sem precisar carregar as mensagens.
 */
export class ChatSummary {
  /**
   * @param {Object} props
   * @param {string} props.id
   * @param {string} props.title
   * @param {number} props.messageCount
   * @param {Date|null} props.firstDate
   * @param {{preview: string, isOwn: boolean, date: Date}|null} props.lastMessage
   * @param {{images: number, videos: number}} props.media
   */
  constructor({ id, title, messageCount, firstDate, lastMessage, media }) {
    this.id = id;
    this.title = title;
    this.messageCount = messageCount;
    this.firstDate = firstDate;
    this.lastMessage = lastMessage;
    this.media = media;
    this.searchText = fold(`${title}\n${lastMessage ? lastMessage.preview : ''}`);
    Object.freeze(this);
  }

  /** @param {Object} dto item retornado pela API */
  static fromDto(dto) {
    return new ChatSummary({
      ...dto,
      firstDate: dto.firstDate ? new Date(dto.firstDate) : null,
      lastMessage: dto.lastMessage ? Object.freeze({ ...dto.lastMessage, date: new Date(dto.lastMessage.date) }) : null,
      media: Object.freeze({ ...dto.media }),
    });
  }

  get hasGallery() {
    return this.media.images + this.media.videos > 0;
  }

  /** @param {string} foldedQuery termo já dobrado */
  matches(foldedQuery) {
    return !foldedQuery || this.searchText.includes(foldedQuery);
  }
}
