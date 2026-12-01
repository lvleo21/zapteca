import { GALLERY_MEDIA_TYPES, MediaType } from '#shared/constants.js';

/**
 * Uma conversa: título, pasta de mídias e lista ordenada de mensagens.
 */
export class Chat {
  /**
   * @param {Object} props
   * @param {string} props.id
   * @param {string} props.title
   * @param {string} props.folderPath caminho absoluto da pasta da exportação
   * @param {import('./Message.js').Message[]} props.messages
   */
  constructor({ id, title, folderPath, messages }) {
    this.id = id;
    this.title = title;
    this.folderPath = folderPath;
    this.messages = Object.freeze([...messages]);
    this.#attachmentFiles = new Set(this.messages.filter((m) => m.attachment).map((m) => m.attachment.fileName));
    Object.freeze(this);
  }

  #attachmentFiles;
  #gallery = null;

  get size() {
    return this.messages.length;
  }

  get firstDate() {
    return this.messages.length ? this.messages[0].date : null;
  }

  /** Última mensagem que não é do sistema. */
  get lastMessage() {
    for (let i = this.messages.length - 1; i >= 0; i -= 1) {
      if (!this.messages[i].isSystem) return this.messages[i];
    }
    return this.messages.at(-1) || null;
  }

  get lastDate() {
    return this.lastMessage ? this.lastMessage.date : null;
  }

  /** Mensagens com foto ou vídeo, em ordem cronológica. */
  get galleryMessages() {
    this.#gallery ??= this.messages.filter((m) => m.attachment && GALLERY_MEDIA_TYPES.includes(m.attachment.type));
    return this.#gallery;
  }

  get mediaCounts() {
    const images = this.galleryMessages.filter((m) => m.attachment.type === MediaType.IMAGE).length;
    return { images, videos: this.galleryMessages.length - images };
  }

  /** @param {number} index */
  previousOf(index) {
    return index > 0 ? this.messages[index - 1] : null;
  }

  /**
   * Indica se o arquivo é citado por alguma mensagem. Apenas esses
   * arquivos podem ser servidos.
   * @param {string} fileName
   */
  referencesFile(fileName) {
    return this.#attachmentFiles.has(fileName);
  }
}
