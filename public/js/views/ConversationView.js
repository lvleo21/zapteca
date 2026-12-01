import { AudioPlayer } from '../components/AudioPlayer.js';
import { Avatar } from '../components/Avatar.js';
import { ChatSearch } from '../components/ChatSearch.js';
import { EmptyState } from '../components/EmptyState.js';
import { el, refs } from '../utils/dom.js';
import { TextHighlighter } from '../utils/TextHighlighter.js';

const LOAD_OLDER_THRESHOLD = 400;
const SHOW_SCROLL_BUTTON_DISTANCE = 600;
/** Mensagens extras carregadas acima de uma ocorrência antiga (contexto). */
const REVEAL_CONTEXT = 20;

/**
 * Painel da conversa aberta. Mostra a página mais recente e busca as
 * antigas na API ao rolar para cima (ou ao navegar até uma ocorrência).
 *
 * Toda troca de conversa incrementa `session`; respostas que chegarem
 * depois de uma troca são descartadas.
 */
export class ConversationView {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.root elemento com os data-ref do painel
   * @param {import('../components/MessageRenderer.js').MessageRenderer} options.renderer
   * @param {import('../utils/DateFormatter.js').DateFormatter} options.dates
   * @param {import('../services/ChatService.js').ChatService} options.chatService
   * @param {number} options.pageSize
   * @param {number} options.maxPageSize
   * @param {{debounceMs: number, minLength: number, maxLength: number}} options.search
   * @param {(summary: import('../models/ChatSummary.js').ChatSummary, messageId: string) => void} options.onOpenMedia
   * @param {(summary: import('../models/ChatSummary.js').ChatSummary) => void} options.onOpenGallery
   * @param {() => void} options.onBack voltar/fechar a conversa
   */
  constructor({ root, renderer, dates, chatService, pageSize, maxPageSize, search, onOpenMedia, onOpenGallery, onBack }) {
    this.refs = refs(root);
    this.renderer = renderer;
    this.dates = dates;
    this.chatService = chatService;
    this.pageSize = pageSize;
    this.maxPageSize = maxPageSize;
    this.onOpenMedia = onOpenMedia;
    this.onOpenGallery = onOpenGallery;

    /** @type {import('../models/ChatSummary.js').ChatSummary|null} conversa com mensagens exibidas */
    this.summary = null;
    this.renderedFrom = 0;
    this.olderRequest = null;
    this.session = 0;
    this.revealToken = 0;
    this.scrollFrame = 0;
    /** Termo (já dobrado) destacado e as mensagens que o contêm. */
    this.highlight = { query: '', messageIds: new Set() };

    this.#bindEvents(onBack);
    this.search = new ChatSearch({ refs: this.refs, view: this, chatService, ...search });
  }

  get chatId() {
    return this.summary?.id ?? null;
  }

  #bindEvents(onBack) {
    const { scroller, list, back, closeButton, scrollBottom, galleryButton } = this.refs;

    back.addEventListener('click', onBack);
    closeButton.addEventListener('click', onBack);
    galleryButton.addEventListener('click', () => this.summary && this.onOpenGallery(this.summary));
    scrollBottom.addEventListener('click', () => this.scrollToBottom(true));

    scroller.addEventListener(
      'scroll',
      () => {
        if (this.scrollFrame) return;
        this.scrollFrame = requestAnimationFrame(() => {
          this.scrollFrame = 0;
          this.#onScroll();
        });
      },
      { passive: true },
    );

    list.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-action="open-media"]');
      if (trigger && this.summary) this.onOpenMedia(this.summary, trigger.dataset.messageId);
    });
  }

  /** @param {import('../models/ChatSummary.js').ChatSummary} summary */
  showLoading(summary) {
    this.#showPanel(summary, 'Carregando conversa…');
    this.refs.list.replaceChildren(this.#renderStatus('Carregando mensagens…'));
  }

  /**
   * @param {import('../models/ChatSummary.js').ChatSummary} summary
   * @param {string} message
   * @param {() => void} onRetry
   */
  showError(summary, message, onRetry) {
    this.#showPanel(summary, 'Erro ao carregar');
    this.refs.list.replaceChildren(
      this.#renderEmpty({
        icon: 'alert',
        tone: 'error',
        title: 'Não foi possível abrir esta conversa',
        description: message,
        actions: [{ label: 'Tentar de novo', icon: 'refresh', onClick: onRetry }],
      }),
    );
  }

  /**
   * @param {import('../models/ChatSummary.js').ChatSummary} summary
   * @param {{messages: import('../models/Message.js').Message[], start: number}} page página mais recente
   */
  open(summary, page) {
    const subtitle = summary.firstDate
      ? `${summary.messageCount.toLocaleString('pt-BR')} mensagens · desde ${this.dates.date(summary.firstDate)}`
      : 'Sem mensagens';
    this.#showPanel(summary, subtitle);

    this.summary = summary;
    this.search.setChat(summary);
    this.refs.galleryButton.disabled = !summary.hasGallery;

    this.renderedFrom = page.start;
    if (page.messages.length) {
      this.refs.list.replaceChildren(this.#renderMessages(page.messages));
    } else {
      this.refs.list.replaceChildren(
        this.#renderEmpty({
          icon: 'inbox',
          title: 'Nenhuma mensagem por aqui',
          description: 'O arquivo desta conversa está vazio ou num formato que o Zapteca ainda não reconhece (por enquanto, só exportações do WhatsApp em inglês).',
        }),
      );
    }
    this.#updateLoader();
    this.scrollToBottom(false);
  }

  close() {
    AudioPlayer.stopCurrent();
    this.session += 1;
    this.summary = null;
    this.search.setChat(null);
    this.refs.panel.hidden = true;
    this.refs.empty.hidden = false;
    this.refs.list.replaceChildren();
  }

  /**
   * Abre a busca da conversa com o termo e vai até a mensagem indicada.
   * @param {string} rawQuery
   * @param {string} messageId
   */
  searchFor(rawQuery, messageId) {
    this.search.openWith(rawQuery, { messageId });
  }

  scrollToBottom(smooth) {
    const { scroller } = this.refs;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }

  /**
   * Carrega mensagens anteriores às já exibidas. Com `untilIndex`,
   * garante que essa mensagem fique renderizada (em uma só requisição).
   * @param {{untilIndex?: number}} [options]
   */
  async loadOlder({ untilIndex } = {}) {
    if (!this.summary || this.renderedFrom === 0) return;
    if (this.olderRequest) {
      await this.olderRequest.catch(() => {});
      if (untilIndex !== undefined && this.summary && this.renderedFrom > untilIndex) await this.loadOlder({ untilIndex });
      return;
    }

    const session = this.session;
    const before = this.renderedFrom;
    const wanted = untilIndex === undefined ? this.pageSize : Math.max(this.pageSize, before - untilIndex + REVEAL_CONTEXT);
    this.olderRequest = this.chatService.getMessages(this.chatId, { before, limit: Math.min(wanted, this.maxPageSize) });

    try {
      const page = await this.olderRequest;
      if (session !== this.session) return;
      this.#prepend(page);
    } catch (error) {
      if (session !== this.session) return;
      console.error(error);
      this.refs.loader.textContent = 'Não foi possível carregar mensagens antigas. Role para tentar de novo.';
      return;
    } finally {
      if (session === this.session) this.olderRequest = null;
    }

    if (untilIndex !== undefined && this.renderedFrom > untilIndex) await this.loadOlder({ untilIndex });
  }

  /**
   * Destaca o termo nas mensagens já renderizadas (e nas que vierem a ser).
   * @param {string} foldedQuery termo dobrado; vazio limpa os destaques
   * @param {Set<string>} messageIds mensagens que contêm o termo
   */
  setHighlight(foldedQuery, messageIds) {
    const { list } = this.refs;
    TextHighlighter.clear(list);
    this.highlight = { query: foldedQuery, messageIds: foldedQuery ? messageIds : new Set() };
    if (!foldedQuery) return;

    list.querySelectorAll('[data-message-id]').forEach((element) => {
      if (messageIds.has(element.dataset.messageId)) this.#highlightElement(element);
    });
  }

  /**
   * Garante que a mensagem esteja renderizada, marca a ocorrência como
   * atual e rola até ela.
   * @param {{messageIndex: number, messageId: string, nth: number}} occurrence
   */
  async revealOccurrence({ messageIndex, messageId, nth }) {
    const session = this.session;
    const token = ++this.revealToken;
    if (messageIndex < this.renderedFrom) await this.loadOlder({ untilIndex: messageIndex });
    if (session !== this.session || token !== this.revealToken) return;

    const { list } = this.refs;
    list.querySelectorAll('.search-mark--current').forEach((mark) => mark.classList.remove('search-mark--current'));
    const element = list.querySelector(`[data-message-id="${CSS.escape(messageId)}"]`);
    if (!element) return;

    const marks = element.querySelectorAll(`.search-mark[data-nth="${nth}"]`);
    marks.forEach((mark) => mark.classList.add('search-mark--current'));
    (marks[0] || element).scrollIntoView({ block: 'center' });
  }

  /** Mostra o painel com o cabeçalho preenchido e sem mensagens ativas. */
  #showPanel(summary, subtitleText) {
    AudioPlayer.stopCurrent();
    const { empty, panel, avatar, title, subtitle, galleryButton, loader, scrollBottom } = this.refs;

    this.session += 1;
    this.summary = null;
    this.olderRequest = null;
    this.search.setChat(null);

    empty.hidden = true;
    panel.hidden = false;
    loader.hidden = true;
    scrollBottom.hidden = true;
    galleryButton.disabled = true;

    avatar.replaceChildren(Avatar.create(summary.title, 40));
    title.textContent = summary.title;
    subtitle.textContent = subtitleText;
  }

  #prepend(page) {
    const { scroller, list } = this.refs;
    const previousHeight = scroller.scrollHeight;

    list.prepend(this.#renderMessages(page.messages));
    this.renderedFrom = page.start;
    this.#updateLoader();

    // Mantém a posição visual após inserir conteúdo acima.
    scroller.scrollTop += scroller.scrollHeight - previousHeight;
  }

  /** Elementos das mensagens, com separadores de data e destaques da busca. */
  #renderMessages(messages) {
    const fragment = document.createDocumentFragment();
    for (const message of messages) {
      if (message.startsDay) fragment.append(this.renderer.renderDateSeparator(message.date));
      const element = this.renderer.render(message);
      if (this.highlight.messageIds.has(message.id)) this.#highlightElement(element);
      fragment.append(element);
    }
    return fragment;
  }

  #highlightElement(messageElement) {
    messageElement
      .querySelectorAll('.bubble__text:not(.bubble__text--notice)')
      .forEach((textElement) => TextHighlighter.highlight(textElement, this.highlight.query));
  }

  #renderStatus(text) {
    return el('li', { className: 'messages__status', text });
  }

  /** Estado vazio centralizado na área de mensagens. */
  #renderEmpty(options) {
    return el('li', { className: 'messages__empty' }, [EmptyState.create(options)]);
  }

  #onScroll() {
    const { scroller, scrollBottom } = this.refs;
    if (scroller.scrollTop < LOAD_OLDER_THRESHOLD) this.loadOlder().catch((error) => console.error(error));

    const distanceFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    scrollBottom.hidden = distanceFromBottom < SHOW_SCROLL_BUTTON_DISTANCE;
  }

  #updateLoader() {
    this.refs.loader.hidden = this.renderedFrom === 0;
    this.refs.loader.textContent = 'Carregando mensagens antigas…';
  }
}
