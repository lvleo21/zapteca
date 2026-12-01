import { fold } from '/shared/text/fold.js';
import { EmptyState } from '../components/EmptyState.js';

/**
 * Estado vazio da busca na barra lateral. Combina as duas seções
 * (conversas e mensagens) para que a barra nunca fique em branco:
 *
 * - termo curto e nenhuma conversa bate → explica o mínimo de letras;
 * - nada bate em lugar nenhum → um único aviso com o termo buscado.
 */
export class SidebarSearchState {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.element contêiner do aviso
   * @param {HTMLInputElement} options.input campo de busca da barra lateral
   * @param {import('./ChatListView.js').ChatListView} options.chatList
   * @param {import('./GlobalSearchView.js').GlobalSearchView} options.globalSearch
   * @param {number} options.minLength
   */
  constructor({ element, input, chatList, globalSearch, minLength }) {
    this.element = element;
    this.input = input;
    this.chatList = chatList;
    this.globalSearch = globalSearch;
    this.minLength = minLength;
  }

  /** Recalcula o aviso. Chamar após o filtro de conversas e após cada busca de mensagens. */
  update() {
    const rawQuery = this.input.value.trim();
    const query = fold(rawQuery);

    if (!query || this.chatList.visibleCount > 0) {
      this.#hide();
    } else if (query.length < this.minLength) {
      this.#show(
        EmptyState.create({
          icon: 'search',
          size: 'sm',
          title: 'Nenhuma conversa encontrada',
          description: `Digite pelo menos ${this.minLength} letras para buscar também dentro das mensagens.`,
        }),
      );
    } else if (this.globalSearch.status === 'done' && this.globalSearch.total === 0) {
      this.globalSearch.hide();
      this.#show(
        EmptyState.create({
          icon: 'search',
          size: 'sm',
          title: `Nada encontrado para “${rawQuery}”`,
          description: 'Confira a grafia ou tente outra palavra. A busca ignora acentos e maiúsculas.',
        }),
      );
    } else {
      this.#hide();
    }
  }

  #show(content) {
    this.element.replaceChildren(content);
    this.element.hidden = false;
  }

  #hide() {
    this.element.hidden = true;
    this.element.replaceChildren();
  }
}
