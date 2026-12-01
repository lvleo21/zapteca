import { EmptyState } from './components/EmptyState.js';
import { GalleryModal } from './components/GalleryModal.js';
import { MediaViewer } from './components/MediaViewer.js';
import { MessageRenderer } from './components/MessageRenderer.js';
import { DateFormatter } from './utils/DateFormatter.js';
import { Icons } from './utils/Icons.js';
import { ChatListView } from './views/ChatListView.js';
import { ConversationView } from './views/ConversationView.js';
import { GlobalSearchView } from './views/GlobalSearchView.js';
import { ImportView } from './views/ImportView.js';
import { SidebarSearchState } from './views/SidebarSearchState.js';
import { WelcomeView } from './views/WelcomeView.js';

const ROUTE = /^#\/chat\/([\w-]+)$/;
const APP_NAME = 'Zapteca';
/** Intervalo para procurar conversas novas enquanto o acervo está vazio. */
const EMPTY_POLL_MS = 4000;
/** Intervalo mínimo entre atualizações da lista ao voltar para a aba. */
const REFRESH_THROTTLE_MS = 3000;

/**
 * Orquestra as views, os modais, a navegação por hash (#/chat/<id>) e a
 * atualização da lista de conversas.
 */
export class App {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.root
   * @param {import('./services/ChatService.js').ChatService} options.chatService
   * @param {Awaited<ReturnType<import('./api/ChatApi.js').ChatApi['getSettings']>>} options.settings
   * @param {import('./models/ChatSummary.js').ChatSummary[]} options.chats
   * @param {typeof import('./config.js').ClientConfig} options.config
   */
  constructor({ root, chatService, settings, chats, config }) {
    this.root = root;
    this.chatService = chatService;
    this.settings = settings;
    this.initialChats = chats;
    /** @type {Map<string, import('./models/ChatSummary.js').ChatSummary>} */
    this.chats = new Map();
    this.config = config;
    this.dates = new DateFormatter(config.locale);
    /** Conversa pedida pela rota atual; descarta carregamentos atrasados. */
    this.currentRouteId = null;
    /** Resultado da busca global a exibir quando a conversa terminar de abrir. */
    this.pendingJump = null;
    this.pollTimer = null;
    this.lastRefreshAt = 0;
  }

  start() {
    Icons.hydrate(document);

    this.viewer = new MediaViewer(document.getElementById('media-viewer'), { dates: this.dates });
    this.gallery = new GalleryModal(document.getElementById('gallery-modal'), {
      dates: this.dates,
      onOpenMedia: (items, messageId) => this.viewer.open(items, messageId),
    });

    const sidebarSearch = document.getElementById('chat-search');
    this.chatList = new ChatListView({
      listElement: document.getElementById('chat-list'),
      headingElement: document.getElementById('chat-list-heading'),
      searchInput: sidebarSearch,
      dates: this.dates,
      onSelect: (chatId) => App.navigate(chatId),
    });

    this.globalSearch = new GlobalSearchView({
      root: document.getElementById('global-search'),
      input: sidebarSearch,
      chatService: this.chatService,
      dates: this.dates,
      debounceMs: this.config.searchDebounceMs,
      minLength: this.settings.search.minLength,
      onSelect: (hit, rawQuery) => this.openSearchHit(hit, rawQuery),
      onChange: () => this.searchState.update(),
    });

    this.searchState = new SidebarSearchState({
      element: document.getElementById('sidebar-search-empty'),
      input: sidebarSearch,
      chatList: this.chatList,
      globalSearch: this.globalSearch,
      minLength: this.settings.search.minLength,
    });
    // Registrado depois do ChatListView: roda com o filtro já aplicado.
    sidebarSearch.addEventListener('input', () => this.searchState.update());

    this.importer = new ImportView({
      root: document.getElementById('import'),
      chatService: this.chatService,
      onImported: (summary) => this.#onImported(summary),
    });

    this.welcome = new WelcomeView(document.querySelector('#conversation [data-ref="empty"]'), {
      onImport: () => this.importer.open(),
    });

    this.conversation = new ConversationView({
      root: document.getElementById('conversation'),
      renderer: new MessageRenderer({ dates: this.dates }),
      dates: this.dates,
      chatService: this.chatService,
      pageSize: this.settings.pageSize,
      maxPageSize: this.settings.maxPageSize,
      search: { debounceMs: this.config.searchDebounceMs, ...this.settings.search },
      onOpenMedia: (summary, messageId) => this.#withGallery(summary, (items) => this.viewer.open(items, messageId)),
      onOpenGallery: (summary) => this.#withGallery(summary, (items) => this.gallery.open(summary, items)),
      onBack: () => App.navigate(null),
    });

    this.#applyChats(this.initialChats);
    window.addEventListener('hashchange', () => this.route());
    window.addEventListener('focus', () => this.refreshChats({ throttle: true }));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.refreshChats({ throttle: true });
    });
    this.route();
    return this;
  }

  static navigate(chatId) {
    window.location.hash = chatId ? `#/chat/${chatId}` : '';
  }

  /**
   * Busca a lista de conversas de novo (pastas novas em data/ aparecem
   * sem recarregar a página).
   * @param {{throttle?: boolean}} [options]
   */
  async refreshChats({ throttle = false } = {}) {
    if (throttle && Date.now() - this.lastRefreshAt < REFRESH_THROTTLE_MS) return;
    this.lastRefreshAt = Date.now();
    try {
      this.#applyChats(await this.chatService.listChats());
    } catch (error) {
      console.error(error);
      this.#schedulePoll();
    }
  }

  /**
   * Abre a conversa do resultado com a busca interna posicionada na mensagem.
   * @param {import('./models/SearchHit.js').SearchHit} hit
   * @param {string} rawQuery
   */
  openSearchHit(hit, rawQuery) {
    this.pendingJump = { chatId: hit.chat.id, messageId: hit.message.id, rawQuery };
    if (this.currentRouteId === hit.chat.id) {
      // Já está na conversa: pula agora se ela estiver aberta (senão, ao terminar de abrir).
      this.root.classList.add('app--chat-open');
      this.#consumePendingJump(hit.chat.id);
    } else {
      App.navigate(hit.chat.id);
    }
  }

  async route() {
    const match = ROUTE.exec(window.location.hash);
    const summary = match ? this.chats.get(match[1]) ?? null : null;
    const routeId = summary?.id ?? null;
    this.currentRouteId = routeId;

    // Trocar de conversa (ex.: botão voltar do navegador) fecha os modais.
    this.viewer.close();
    this.gallery.close();

    // Torna o painel visível (mobile) antes de abrir, para a rolagem ao fim funcionar.
    this.root.classList.toggle('app--chat-open', Boolean(summary));
    this.chatList.setActive(routeId);
    document.title = summary ? `${summary.title} · ${APP_NAME}` : APP_NAME;

    if (!summary) {
      this.conversation.close();
      return;
    }
    if (this.conversation.chatId === routeId) return;

    this.conversation.showLoading(summary);
    try {
      const page = await this.chatService.getMessages(routeId, { limit: this.settings.pageSize });
      if (this.currentRouteId === routeId) {
        this.conversation.open(summary, page);
        this.#consumePendingJump(routeId);
      }
    } catch (error) {
      console.error(error);
      if (this.currentRouteId === routeId) this.conversation.showError(summary, error.message, () => this.route());
    }
  }

  /** Atualiza tudo que depende da lista de conversas. */
  #applyChats(chats) {
    this.chats = new Map(chats.map((chat) => [chat.id, chat]));
    const isEmpty = chats.length === 0;

    this.root.classList.toggle('app--empty', isEmpty);
    document.getElementById('sidebar-search').hidden = isEmpty;
    this.#renderNoChats(isEmpty);

    this.chatList.setChats(chats);
    this.searchState.update();
    this.welcome.render(chats);

    // Link direto para uma conversa que acabou de aparecer.
    if (!this.currentRouteId && ROUTE.test(window.location.hash)) this.route();
    if (isEmpty) this.#schedulePoll();
  }

  #renderNoChats(isEmpty) {
    const container = document.getElementById('sidebar-no-chats');
    container.hidden = !isEmpty;
    container.replaceChildren(
      ...(isEmpty
        ? [
            EmptyState.create({
              icon: 'folder',
              size: 'sm',
              title: 'Nenhuma conversa ainda',
              description: 'Use o botão Importar conversa, logo abaixo, ou siga os passos ao lado.',
            }),
          ]
        : []),
    );
  }

  /** Mostra a conversa recém-importada. */
  async #onImported(summary) {
    await this.refreshChats();
    App.navigate(summary.id);
  }

  #schedulePoll() {
    clearTimeout(this.pollTimer);
    this.pollTimer = setTimeout(() => this.refreshChats(), EMPTY_POLL_MS);
  }

  #consumePendingJump(chatId) {
    const jump = this.pendingJump;
    if (!jump || jump.chatId !== chatId || this.conversation.chatId !== chatId) return;
    this.pendingJump = null;
    this.conversation.searchFor(jump.rawQuery, jump.messageId);
  }

  /** Busca a galeria da conversa (em cache) e executa a ação se a conversa ainda for a atual. */
  async #withGallery(summary, action) {
    try {
      const items = await this.chatService.getGallery(summary.id);
      if (this.currentRouteId === summary.id) action(items);
    } catch (error) {
      console.error(error);
    }
  }
}
