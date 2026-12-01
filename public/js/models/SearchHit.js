/**
 * Resultado da busca global: uma mensagem de alguma conversa que contém
 * o termo, com um trecho para exibir.
 */
export class SearchHit {
  /**
   * @param {Object} props
   * @param {{id: string, title: string}} props.chat
   * @param {{id: string, index: number, date: Date, sender: string|null, isOwn: boolean, attachmentType: string|null}} props.message
   * @param {number} props.occurrences ocorrências do termo na mensagem
   * @param {string} props.snippet trecho em volta da primeira ocorrência
   */
  constructor({ chat, message, occurrences, snippet }) {
    this.chat = chat;
    this.message = message;
    this.occurrences = occurrences;
    this.snippet = snippet;
    Object.freeze(this);
  }

  /** @param {Object} dto item retornado por GET /api/search */
  static fromDto(dto) {
    return new SearchHit({
      ...dto,
      chat: Object.freeze({ ...dto.chat }),
      message: Object.freeze({ ...dto.message, date: new Date(dto.message.date) }),
    });
  }
}
