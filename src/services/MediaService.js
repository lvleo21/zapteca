import { NotFoundError } from '../core/errors.js';

/** Nome de arquivo simples: sem barras, sem começar com ponto. */
const SAFE_FILE_NAME = /^[\w-][\w.-]*$/;

/**
 * Resolve qual arquivo de mídia pode ser entregue. Só são servidos
 * arquivos citados por alguma mensagem da conversa, o que impede o
 * acesso a qualquer outro arquivo das pastas (ou fora delas).
 */
export class MediaService {
  /** @param {{chatService: import('./ChatService.js').ChatService}} deps */
  constructor({ chatService }) {
    this.chatService = chatService;
  }

  /**
   * @param {string} chatId
   * @param {string} fileName
   * @returns {Promise<{root: string, fileName: string}>}
   * @throws {NotFoundError}
   */
  async resolve(chatId, fileName) {
    if (!SAFE_FILE_NAME.test(fileName)) throw new NotFoundError('Mídia não encontrada.');

    const chat = await this.chatService.getChat(chatId);
    if (!chat.referencesFile(fileName)) throw new NotFoundError('Mídia não encontrada.');

    return { root: chat.folderPath, fileName };
  }
}
