import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError, ConflictError, ValidationError } from '../core/errors.js';

/** Pasta temporária (dentro de data/, ignorada pelo scanner e pelo watcher). */
export const STAGING_DIR_NAME = '.staging';

const MAX_NAME_LENGTH = 120;
/** Caracteres proibidos em nomes de pasta/arquivo em algum sistema operacional. */
const FORBIDDEN_CHARS = /[\p{Cc}/\\:*?"<>|]/gu;

/**
 * Importa uma exportação enviada pelo navegador para data/.
 *
 * Os arquivos chegam numa pasta temporária; só depois de validados (um
 * único .txt num formato reconhecido, nome livre) a pasta é movida de uma
 * vez para data/. Assim uma importação pela metade nunca vira conversa.
 */
export class ImportService {
  /**
   * @param {Object} deps
   * @param {string} deps.dataDir
   * @param {import('../parsing/WhatsAppParser.js').WhatsAppParser} deps.parser
   * @param {import('../repositories/ChatRepository.js').ChatRepository} deps.chatRepository
   * @param {import('./ChatService.js').ChatService} deps.chatService
   * @param {import('../core/Logger.js').Logger} deps.logger
   */
  constructor({ dataDir, parser, chatRepository, chatService, logger }) {
    this.dataDir = dataDir;
    this.stagingRoot = path.join(dataDir, STAGING_DIR_NAME);
    this.parser = parser;
    this.chatRepository = chatRepository;
    this.chatService = chatService;
    this.logger = logger;
  }

  /** Cria uma pasta temporária exclusiva para uma importação. */
  async createStaging() {
    const dir = path.join(this.stagingRoot, randomUUID());
    await fs.mkdir(dir, { recursive: true });
    return dir;
  }

  /** Remove uma pasta temporária (sem erro se já não existir). */
  async discard(stagingDir) {
    if (stagingDir) await fs.rm(stagingDir, { recursive: true, force: true });
  }

  /** Apaga sobras de importações interrompidas (ex.: servidor reiniciado no meio). */
  async cleanStaging() {
    await fs.rm(this.stagingRoot, { recursive: true, force: true });
  }

  /**
   * Valida os arquivos recebidos e move a pasta para data/.
   *
   * @param {{stagingDir: string, folderName: string, fileNames: string[]}} upload
   * @returns {Promise<import('../domain/Chat.js').Chat>} a conversa importada
   * @throws {ValidationError|ConflictError|AppError}
   */
  async finalize({ stagingDir, folderName, fileNames }) {
    const textFiles = fileNames.filter((name) => name.toLowerCase().endsWith('.txt'));
    if (textFiles.length !== 1) {
      throw new ValidationError(
        textFiles.length
          ? 'A pasta tem mais de um arquivo .txt. Selecione a pasta de uma única conversa.'
          : 'A pasta não tem o arquivo .txt da conversa. Selecione a pasta que veio dentro do .zip exportado.',
      );
    }

    const name = ImportService.sanitizeName(folderName) || ImportService.sanitizeName(textFiles[0].replace(/\.txt$/i, ''));
    if (!name) throw new ValidationError('Nome de pasta inválido.');

    const text = await fs.readFile(path.join(stagingDir, textFiles[0]), 'utf8');
    const preview = this.parser.parse({ id: 'import', title: name, folderPath: stagingDir, text });
    if (preview.size === 0) {
      throw new AppError('O arquivo .txt não está num formato de exportação reconhecido (por enquanto, só exportações do WhatsApp em inglês).', {
        status: 422,
        code: 'UNRECOGNIZED_FORMAT',
      });
    }

    const destination = path.join(this.dataDir, name);
    if (await ImportService.#exists(destination)) {
      throw new ConflictError(`Já existe uma conversa na pasta "${name}". Remova ou renomeie essa pasta em data/ antes de importar de novo.`);
    }

    await fs.rename(stagingDir, destination);
    this.logger.info(`Conversa importada: ${fileNames.length} arquivo(s) em data/${name}`);

    this.chatRepository.invalidate();
    const chat = (await this.chatService.listChats()).find((item) => item.folderPath === destination);
    if (!chat) throw new AppError('A conversa foi importada, mas não pôde ser carregada.');
    return chat;
  }

  /**
   * Nome seguro para pasta/arquivo: sem separadores, caracteres de
   * controle ou proibidos, sem começar com ponto e com tamanho limitado.
   * @param {string} raw
   * @returns {string} vazio se nada sobrar
   */
  static sanitizeName(raw) {
    const name = String(raw ?? '')
      .normalize('NFC')
      .replace(FORBIDDEN_CHARS, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s]+/, '') // sem "../" nem nomes ocultos
      .replace(/[.\s]+$/, '') // Windows não aceita ponto/espaço no fim
      .slice(0, MAX_NAME_LENGTH)
      .trim();
    return name === '.' || name === '..' ? '' : name;
  }

  static async #exists(target) {
    try {
      await fs.access(target);
      return true;
    } catch {
      return false;
    }
  }
}
