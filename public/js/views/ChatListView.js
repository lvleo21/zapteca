import { fold } from '/shared/text/fold.js';
import { Avatar } from '../components/Avatar.js';
import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';

/**
 * Lista de conversas da barra lateral, com filtro local.
 */
export class ChatListView {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.listElement
   * @param {HTMLElement} options.headingElement título "Conversas", visível só durante a busca
   * @param {HTMLInputElement} options.searchInput
   * @param {import('../utils/DateFormatter.js').DateFormatter} options.dates
   * @param {(chatId: string) => void} options.onSelect
   */
  constructor({ listElement, headingElement, searchInput, dates, onSelect }) {
    this.list = listElement;
    this.heading = headingElement;
    this.searchInput = searchInput;
    this.dates = dates;
    this.onSelect = onSelect;
    /** @type {import('../models/ChatSummary.js').ChatSummary[]} */
    this.chats = [];
    this.activeId = null;
    /** Quantas conversas passaram no filtro atual. */
    this.visibleCount = 0;

    this.searchInput.addEventListener('input', () => this.render());
    this.searchInput.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.searchInput.value) return;
      event.preventDefault();
      this.searchInput.value = '';
      this.searchInput.dispatchEvent(new Event('input'));
    });
    this.list.addEventListener('click', (event) => {
      const item = event.target.closest('[data-chat-id]');
      if (item) this.onSelect(item.dataset.chatId);
    });
  }

  /** @param {import('../models/ChatSummary.js').ChatSummary[]} chats */
  setChats(chats) {
    this.chats = chats;
    this.render();
  }

  setActive(chatId) {
    this.activeId = chatId;
    this.list.querySelectorAll('[data-chat-id]').forEach((item) => {
      const isActive = item.dataset.chatId === chatId;
      item.classList.toggle('chat-item--active', isActive);
      item.toggleAttribute('aria-current', isActive);
    });
  }

  render() {
    const query = fold(this.searchInput.value.trim());
    const isSearching = query.length > 0;
    const visible = this.chats.filter((chat) => chat.matches(query));
    this.visibleCount = visible.length;

    // Durante a busca, a seção "Conversas" some se nada bater; os avisos
    // de "nada encontrado" ficam com o SidebarSearchState.
    this.heading.hidden = !isSearching || !visible.length;
    this.list.hidden = !visible.length;
    this.list.replaceChildren(...visible.map((chat) => this.#renderItem(chat)));
    this.setActive(this.activeId);
  }

  #renderItem(chat) {
    const last = chat.lastMessage;
    const preview = el('span', { className: 'chat-item__preview' }, [
      last?.isOwn ? el('span', { className: 'chat-item__ticks', html: Icons.svg('doubleCheck', 16) }) : null,
      last
        ? el('span', { className: 'chat-item__preview-text', text: last.preview })
        : el('span', { className: 'chat-item__preview-text chat-item__preview-text--empty', text: 'Sem mensagens' }),
    ]);

    const button = el('button', { className: 'chat-item', dataset: { chatId: chat.id }, attrs: { type: 'button' } }, [
      Avatar.create(chat.title, 49),
      el('span', { className: 'chat-item__content' }, [
        el('span', { className: 'chat-item__row' }, [
          el('span', { className: 'chat-item__title', text: chat.title }),
          el('span', { className: 'chat-item__date', text: last ? this.dates.listLabel(last.date) : '' }),
        ]),
        el('span', { className: 'chat-item__row' }, [preview]),
      ]),
    ]);

    return el('li', {}, [button]);
  }
}
