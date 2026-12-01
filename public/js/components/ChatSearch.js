import { fold } from '/shared/text/fold.js';
import { debounce } from '../utils/debounce.js';

/**
 * Busca dentro da conversa aberta: lupa flutuante que abre uma barra com
 * campo (com debounce), contador "N de M" e setas para navegar entre as
 * ocorrências. A contagem é feita no servidor; requisições obsoletas são
 * canceladas.
 *
 * ↑ / Enter → anterior (mais antiga) · ↓ / Shift+Enter → próxima · Esc fecha.
 */
export class ChatSearch {
  /**
   * @param {Object} options
   * @param {Object<string, HTMLElement>} options.refs elementos data-ref do painel
   * @param {import('../views/ConversationView.js').ConversationView} options.view
   * @param {import('../services/ChatService.js').ChatService} options.chatService
   * @param {number} options.debounceMs
   * @param {number} options.minLength
   * @param {number} options.maxLength
   */
  constructor({ refs, view, chatService, debounceMs, minLength, maxLength }) {
    this.refs = refs;
    this.view = view;
    this.chatService = chatService;
    this.minLength = minLength;
    this.maxLength = maxLength;

    /** @type {import('../models/ChatSummary.js').ChatSummary|null} */
    this.summary = null;
    this.results = null;
    this.position = -1;
    this.request = null;

    this.runDebounced = debounce(() => this.run(), debounceMs);
    this.refs.searchInput.maxLength = maxLength;
    this.#bindEvents();
  }

  get isOpen() {
    return !this.refs.searchBar.hidden;
  }

  #bindEvents() {
    const { searchToggle, searchInput, searchPrev, searchNext, searchClose } = this.refs;

    searchToggle.addEventListener('click', () => this.open());
    searchClose.addEventListener('click', () => this.close());
    searchPrev.addEventListener('click', () => this.go(-1));
    searchNext.addEventListener('click', () => this.go(1));
    searchInput.addEventListener('input', () => this.runDebounced());

    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        // Enter com busca pendente busca na hora; senão navega.
        if (this.#queryChanged()) {
          this.runDebounced.cancel();
          this.run();
        } else {
          this.go(event.shiftKey ? 1 : -1);
        }
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        this.go(event.key === 'ArrowUp' ? -1 : 1);
      }
    });
  }

  /**
   * Associa a busca a outra conversa (ou a nenhuma), fechando a barra.
   * @param {import('../models/ChatSummary.js').ChatSummary|null} summary
   */
  setChat(summary) {
    this.close();
    this.summary = summary;
    this.refs.searchToggle.disabled = !summary || summary.messageCount === 0;
  }

  open() {
    if (!this.summary) return;
    this.refs.searchBar.hidden = false;
    this.refs.searchToggle.hidden = true;
    this.refs.searchInput.focus();
    this.refs.searchInput.select();
  }

  /**
   * Abre a barra já buscando o termo e posiciona na primeira ocorrência
   * da mensagem indicada (usado pela busca global).
   * @param {string} rawQuery
   * @param {{messageId?: string}} [options]
   */
  openWith(rawQuery, { messageId } = {}) {
    if (!this.summary) return;
    this.open();
    this.refs.searchInput.value = rawQuery;
    this.runDebounced.cancel();
    this.run({ focusMessageId: messageId }).catch((error) => console.error(error));
  }

  close() {
    const wasOpen = this.isOpen;
    this.runDebounced.cancel();
    this.#abortRequest();
    this.refs.searchBar.hidden = true;
    this.refs.searchToggle.hidden = false;
    this.refs.searchInput.value = '';
    this.#setResults(null);
    if (wasOpen) this.refs.searchToggle.focus();
  }

  /** @param {-1|1} step -1 = mais antiga, 1 = mais recente */
  go(step) {
    const total = this.results?.occurrences.length ?? 0;
    const next = this.position + step;
    if (!total || next < 0 || next >= total) return;
    this.position = next;
    this.#reveal();
  }

  /** @param {{focusMessageId?: string}} [options] mensagem cuja ocorrência deve ficar ativa */
  async run({ focusMessageId } = {}) {
    if (!this.summary) return;
    const rawQuery = this.refs.searchInput.value.trim();
    this.#abortRequest();

    if (fold(rawQuery).length < this.minLength) {
      this.#setResults(null);
      return;
    }

    const controller = new AbortController();
    this.request = controller;
    this.refs.searchCount.textContent = 'Buscando…';

    try {
      const results = await this.chatService.search(this.summary.id, rawQuery, { signal: controller.signal });
      if (controller.signal.aborted) return;
      this.#setResults(results, focusMessageId);
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error(error);
      this.#setResults(null);
      this.refs.searchCount.textContent = 'Erro na busca';
    } finally {
      if (this.request === controller) this.request = null;
    }
  }

  #queryChanged() {
    const folded = fold(this.refs.searchInput.value.trim());
    return folded.length >= this.minLength && folded !== (this.results?.query ?? '');
  }

  #abortRequest() {
    this.request?.abort();
    this.request = null;
  }

  #setResults(results, focusMessageId) {
    this.results = results;
    const total = results?.occurrences.length ?? 0;
    // Começa pela mensagem pedida ou pela ocorrência mais recente, como no WhatsApp.
    const focused = focusMessageId ? results.occurrences.findIndex((o) => o.messageId === focusMessageId) : -1;
    this.position = focused >= 0 ? focused : total - 1;

    this.view.setHighlight(total ? results.query : '', results?.messageIds ?? new Set());
    if (total) this.#reveal();
    else this.#updateStatus();
  }

  #reveal() {
    this.view.revealOccurrence(this.results.occurrences[this.position]).catch((error) => console.error(error));
    this.#updateStatus();
  }

  #updateStatus() {
    const { searchCount, searchPrev, searchNext, searchBar } = this.refs;
    const total = this.results?.occurrences.length ?? 0;

    if (!this.results) searchCount.textContent = '';
    else if (!total) searchCount.textContent = 'Nenhum resultado';
    else searchCount.textContent = `${(this.position + 1).toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`;

    searchBar.classList.toggle('chat-search--empty', Boolean(this.results) && !total);
    searchPrev.disabled = !total || this.position <= 0;
    searchNext.disabled = !total || this.position >= total - 1;
  }
}
