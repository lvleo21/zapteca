import { MediaType } from '/shared/constants.js';
import { fold } from '/shared/text/fold.js';
import { Avatar } from '../components/Avatar.js';
import { debounce } from '../utils/debounce.js';
import { el, refs } from '../utils/dom.js';
import { TextHighlighter } from '../utils/TextHighlighter.js';

const ATTACHMENT_ICONS = {
  [MediaType.IMAGE]: '📷',
  [MediaType.VIDEO]: '🎥',
  [MediaType.DOCUMENT]: '📄',
};

/**
 * Seção "Mensagens" da barra lateral: busca o termo digitado em todas as
 * conversas (no servidor) e lista as mensagens encontradas, das mais
 * recentes para as mais antigas, com paginação por "carregar mais".
 */
export class GlobalSearchView {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.root seção com os data-ref
   * @param {HTMLInputElement} options.input campo de busca da barra lateral
   * @param {import('../services/ChatService.js').ChatService} options.chatService
   * @param {import('../utils/DateFormatter.js').DateFormatter} options.dates
   * @param {number} options.debounceMs
   * @param {number} options.minLength
   * @param {(hit: import('../models/SearchHit.js').SearchHit, rawQuery: string) => void} options.onSelect
   * @param {() => void} [options.onChange] chamado quando status/total mudam
   */
  constructor({ root, input, chatService, dates, debounceMs, minLength, onSelect, onChange = () => {} }) {
    this.root = root;
    this.refs = refs(root);
    this.input = input;
    this.chatService = chatService;
    this.dates = dates;
    this.minLength = minLength;
    this.onSelect = onSelect;
    this.onChange = onChange;
    /** @type {'idle'|'loading'|'done'|'error'} */
    this.status = 'idle';
    this.total = 0;

    /** @type {{rawQuery: string, query: string, results: import('../models/SearchHit.js').SearchHit[], hasMore: boolean}|null} */
    this.state = null;
    this.request = null;

    this.runDebounced = debounce(() => this.run(), debounceMs);
    this.#bindEvents();
  }

  #bindEvents() {
    this.input.addEventListener('input', () => {
      // Termo apagado/curto some na hora; termos válidos esperam o debounce.
      if (fold(this.input.value.trim()).length < this.minLength) {
        this.runDebounced.cancel();
        this.run();
      } else {
        this.runDebounced();
      }
    });
    this.refs.more.addEventListener('click', () => this.loadMore());
    this.refs.list.addEventListener('click', (event) => {
      const item = event.target.closest('[data-hit-index]');
      if (item && this.state) this.onSelect(this.state.results[Number(item.dataset.hitIndex)], this.state.rawQuery);
    });
  }

  /** Esconde a seção (o aviso combinado da barra lateral assume). */
  hide() {
    this.root.hidden = true;
  }

  #setStatus(status, total = 0) {
    this.status = status;
    this.total = total;
    this.onChange();
  }

  /** Busca o termo atual do campo (primeira página). */
  async run() {
    const rawQuery = this.input.value.trim();
    this.#abort();

    if (fold(rawQuery).length < this.minLength) {
      this.state = null;
      this.root.hidden = true;
      this.refs.list.replaceChildren();
      this.#setStatus('idle');
      return;
    }

    this.root.hidden = false;
    this.refs.more.hidden = true;
    this.refs.list.replaceChildren();
    this.refs.status.textContent = 'Buscando mensagens…';
    this.#setStatus('loading');

    const page = await this.#fetch(rawQuery, 0);
    if (!page) return;

    this.state = { rawQuery, query: page.query, results: page.results, hasMore: page.hasMore };
    this.refs.list.replaceChildren(...page.results.map((hit, index) => this.#renderHit(hit, index)));
    this.#renderStatus(page);
    this.#setStatus('done', page.total);
  }

  async loadMore() {
    if (!this.state?.hasMore || this.request) return;
    const { rawQuery, results } = this.state;
    this.refs.more.disabled = true;

    const page = await this.#fetch(rawQuery, results.length);
    this.refs.more.disabled = false;
    if (!page || this.state?.rawQuery !== rawQuery) return;

    const offset = results.length;
    this.state.results = [...results, ...page.results];
    this.state.hasMore = page.hasMore;
    this.refs.list.append(...page.results.map((hit, index) => this.#renderHit(hit, offset + index)));
    this.#renderStatus(page);
  }

  /** @returns {Promise<Awaited<ReturnType<import('../services/ChatService.js').ChatService['searchAll']>>|null>} null se cancelada ou com erro */
  async #fetch(rawQuery, offset) {
    const controller = new AbortController();
    this.request = controller;
    try {
      const page = await this.chatService.searchAll(rawQuery, { offset, signal: controller.signal });
      return controller.signal.aborted ? null : page;
    } catch (error) {
      if (error.name === 'AbortError') return null;
      console.error(error);
      this.refs.status.textContent = 'Não foi possível buscar as mensagens. Tente de novo em instantes.';
      this.#setStatus('error');
      return null;
    } finally {
      if (this.request === controller) this.request = null;
    }
  }

  #abort() {
    this.request?.abort();
    this.request = null;
  }

  #renderStatus({ total, chats, hasMore }) {
    const plural = (n, one, many) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
    this.refs.status.textContent = total
      ? `${plural(total, 'mensagem', 'mensagens')} em ${plural(chats, 'conversa', 'conversas')}`
      : 'Nenhuma mensagem encontrada.';
    this.refs.more.hidden = !hasMore;
  }

  #renderHit(hit, index) {
    const { chat, message } = hit;
    const author = message.isOwn ? 'Você' : message.sender !== chat.title ? message.sender : null;
    const icon = ATTACHMENT_ICONS[message.attachmentType];

    const snippet = el('span', { className: 'search-hit__snippet-text', text: hit.snippet });
    TextHighlighter.highlight(snippet, this.state?.query ?? fold(this.input.value.trim()));

    const button = el(
      'button',
      {
        className: 'search-hit',
        dataset: { hitIndex: String(index) },
        attrs: { type: 'button', title: `${chat.title} · ${this.dates.full(message.date)}` },
      },
      [
        Avatar.create(chat.title, 40),
        el('span', { className: 'search-hit__content' }, [
          el('span', { className: 'search-hit__row' }, [
            el('span', { className: 'search-hit__chat', text: chat.title }),
            el('span', { className: 'search-hit__date', text: this.dates.relativeDay(message.date) }),
          ]),
          el('span', { className: 'search-hit__snippet' }, [
            author ? el('span', { className: 'search-hit__author', text: `${author}: ` }) : null,
            icon ? `${icon} ` : null,
            snippet,
          ]),
        ]),
      ],
    );

    return el('li', {}, [button]);
  }
}
