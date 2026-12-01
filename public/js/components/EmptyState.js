import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';

/**
 * Estado vazio padrão do app: ícone em bolha de gel, título, descrição e
 * ações opcionais. Todo texto entra como textNode (seguro para termos
 * digitados pelo usuário).
 */
export class EmptyState {
  /**
   * @param {Object} options
   * @param {string} options.icon nome do ícone (ver Icons)
   * @param {string} options.title
   * @param {string|Array<Node|string>} [options.description]
   * @param {Array<{label: string, icon?: string, onClick: () => void}>} [options.actions]
   * @param {'sm'|'lg'} [options.size] "sm" para listas e painéis estreitos
   * @param {'default'|'error'} [options.tone]
   * @param {Node|null} [options.extra] conteúdo adicional abaixo da descrição
   * @returns {HTMLElement}
   */
  static create({ icon, title, description, actions = [], size = 'lg', tone = 'default', extra = null }) {
    const classes = ['empty-state', `empty-state--${size}`, tone === 'error' && 'empty-state--error'].filter(Boolean).join(' ');

    return el('div', { className: classes, attrs: { role: tone === 'error' ? 'alert' : 'status' } }, [
      el('span', { className: 'empty-state__icon', html: Icons.svg(icon, size === 'sm' ? 26 : 44) }),
      el('h2', { className: 'empty-state__title', text: title }),
      description ? el('p', { className: 'empty-state__description' }, Array.isArray(description) ? description : [description]) : null,
      extra,
      actions.length
        ? el(
            'div',
            { className: 'empty-state__actions' },
            actions.map(({ label, icon: actionIcon, onClick }) =>
              el('button', { className: 'btn', attrs: { type: 'button' }, on: { click: onClick } }, [
                actionIcon ? el('span', { html: Icons.svg(actionIcon, 16) }) : null,
                label,
              ]),
            ),
          )
        : null,
    ]);
  }
}
