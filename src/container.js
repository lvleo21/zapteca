import { Logger } from './core/Logger.js';
import { ChatController } from './http/controllers/ChatController.js';
import { ImportController } from './http/controllers/ImportController.js';
import { MediaController } from './http/controllers/MediaController.js';
import { SearchController } from './http/controllers/SearchController.js';
import { SystemController } from './http/controllers/SystemController.js';
import { ChatPresenter } from './http/presenters/ChatPresenter.js';
import { ChatSourceScanner } from './infrastructure/ChatSourceScanner.js';
import { DirectoryWatcher } from './infrastructure/DirectoryWatcher.js';
import { OwnerDetector } from './parsing/OwnerDetector.js';
import { SystemMessageTranslator } from './parsing/SystemMessageTranslator.js';
import { WhatsAppParser } from './parsing/WhatsAppParser.js';
import { ChatRepository } from './repositories/ChatRepository.js';
import { OwnerResolver } from './repositories/OwnerResolver.js';
import { ChatService } from './services/ChatService.js';
import { ImportService, STAGING_DIR_NAME } from './services/ImportService.js';
import { MediaService } from './services/MediaService.js';
import { SearchService } from './services/SearchService.js';
import { SnippetBuilder } from './services/SnippetBuilder.js';

export const MEDIA_BASE_PATH = '/media';

/**
 * Raiz de composição: o único lugar que instancia e conecta as
 * dependências. As demais classes recebem tudo pelo construtor.
 */
export class Container {
  /**
   * @param {import('./config/AppConfig.js').AppConfig} config
   * @param {{logger?: Logger}} [overrides] útil em testes
   */
  constructor(config, { logger } = {}) {
    this.config = config;
    this.logger = logger ?? new Logger({ level: config.logLevel });

    // Dados
    this.parser = new WhatsAppParser({ translator: new SystemMessageTranslator() });
    this.chatRepository = new ChatRepository({
      scanner: new ChatSourceScanner({ dataDir: config.dataDir }),
      parser: this.parser,
      ownerResolver: new OwnerResolver({ configuredOwner: config.ownerName, detector: new OwnerDetector(), logger: this.logger }),
      logger: this.logger,
    });

    // Serviços
    this.chatService = new ChatService({ chatRepository: this.chatRepository, defaultPageSize: config.pageSize });
    this.searchService = new SearchService({
      chatService: this.chatService,
      snippetBuilder: new SnippetBuilder(),
      minLength: config.searchMinLength,
      maxLength: config.searchMaxLength,
    });
    this.mediaService = new MediaService({ chatService: this.chatService });
    this.importService = new ImportService({
      dataDir: config.dataDir,
      parser: this.parser,
      chatRepository: this.chatRepository,
      chatService: this.chatService,
      logger: this.logger,
    });

    // HTTP
    const presenter = new ChatPresenter({ mediaBasePath: MEDIA_BASE_PATH });
    this.controllers = {
      importController: new ImportController({ importService: this.importService, presenter }),
      chatController: new ChatController({ chatService: this.chatService, searchService: this.searchService, presenter, maxPageSize: config.maxPageSize }),
      mediaController: new MediaController({ mediaService: this.mediaService, maxAge: config.mediaMaxAge }),
      searchController: new SearchController({ searchService: this.searchService, presenter, defaultPageSize: config.searchPageSize }),
      systemController: new SystemController({ config }),
    };

    this.watcher = null;
  }

  /** Inicia recursos de longa duração (watcher de data/ e aquecimento dos índices). */
  start() {
    this.importService.cleanStaging().catch((error) => this.logger.warn(`Não foi possível limpar importações antigas: ${error.message}`));
    this.#warmUp();

    if (this.config.watchData && !this.watcher) {
      this.watcher = new DirectoryWatcher({
        dir: this.config.dataDir,
        // Uploads em andamento não devem disparar remapeamentos.
        ignore: (relativePath) => relativePath.split(/[\\/]/)[0] === STAGING_DIR_NAME,
        logger: this.logger,
      }).start();
      this.watcher.on('change', () => {
        this.logger.info('Alteração em data/ detectada: conversas serão remapeadas.');
        this.chatRepository.invalidate();
        this.#warmUp();
      });
    }
    return this;
  }

  /** Indexa as conversas em segundo plano, sem atrasar a abertura da porta. */
  #warmUp() {
    const startedAt = performance.now();
    this.searchService
      .warmUp()
      .then((count) => this.logger.info(`${count} conversa(s) indexada(s) em ${Math.round(performance.now() - startedAt)} ms`))
      .catch((error) => this.logger.error('Falha ao indexar as conversas', error));
  }

  /** Libera os recursos iniciados em start(). */
  dispose() {
    this.watcher?.close();
    this.watcher = null;
  }
}
