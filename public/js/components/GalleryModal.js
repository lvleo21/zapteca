import { MediaType } from '/shared/constants.js';
import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';

/**
 * Modal com as miniaturas de todas as fotos e vídeos de uma conversa,
 * agrupadas por mês (mais recentes primeiro).
 */
export class GalleryModal {
  /**
   * @param {HTMLElement} root contêiner vazio do modal
   * @param {Object} deps
   * @param {import('../utils/DateFormatter.js').DateFormatter} deps.dates
   * @param {(items: import('../models/Message.js').Message[], messageId: string) => void} deps.onOpenMedia
   */
  constructor(root, { dates, onOpenMedia }) {
    this.root = root;
    this.dates = dates;
    this.onOpenMedia = onOpenMedia;
    this.items = [];
    this.returnFocus = null;
    this.onKeyDown = this.onKeyDown.bind(this);
    this.#build();
  }

  get isOpen() {
    return !this.root.hidden;
  }

  #build() {
    this.title = el('h2', { className: 'gallery__title', attrs: { id: 'gallery-title' } });
    this.subtitle = el('p', { className: 'gallery__subtitle' });
    this.closeButton = el('button', {
      className: 'icon-button',
      attrs: { type: 'button', 'aria-label': 'Fechar galeria', title: 'Fechar' },
      html: Icons.svg('close'),
      on: { click: () => this.close() },
    });
    this.content = el('div', { className: 'gallery__content' });
    this.content.addEventListener('click', (event) => {
      const thumb = event.target.closest('[data-message-id]');
      if (thumb) this.onOpenMedia(this.items, thumb.dataset.messageId);
    });

    const dialog = el('div', { className: 'gallery__dialog', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gallery-title' } }, [
      el('header', { className: 'gallery__header' }, [el('div', { className: 'gallery__heading' }, [this.title, this.subtitle]), this.closeButton]),
      this.content,
    ]);

    this.root.className = 'gallery';
    this.root.replaceChildren(dialog);
    this.root.addEventListener('click', (event) => {
      if (event.target === this.root) this.close();
    });
  }

  /**
   * @param {import('../models/ChatSummary.js').ChatSummary} summary
   * @param {import('../models/Message.js').Message[]} items fotos e vídeos em ordem cronológica
   */
  open(summary, items) {
    this.items = items;
    const photos = items.filter((item) => item.attachment.type === MediaType.IMAGE).length;

    this.title.textContent = `Mídia de ${summary.title}`;
    this.subtitle.textContent = `${GalleryModal.plural(photos, 'foto', 'fotos')} · ${GalleryModal.plural(items.length - photos, 'vídeo', 'vídeos')}`;
    this.content.replaceChildren(items.length ? this.#renderGroups(items) : this.#renderEmpty());
    this.content.scrollTop = 0;

    this.returnFocus = document.activeElement;
    this.root.hidden = false;
    document.addEventListener('keydown', this.onKeyDown);
    this.closeButton.focus();
  }

  close() {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.content.replaceChildren();
    this.items = [];
    document.removeEventListener('keydown', this.onKeyDown);
    this.returnFocus?.focus();
  }

  onKeyDown(event) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    this.close();
  }

  static plural(count, singular, pluralForm) {
    return `${count.toLocaleString('pt-BR')} ${count === 1 ? singular : pluralForm}`;
  }

  /** Agrupa por mês, do mais recente para o mais antigo. */
  #renderGroups(items) {
    const fragment = document.createDocumentFragment();
    let currentKey = null;
    let grid = null;

    for (let i = items.length - 1; i >= 0; i -= 1) {
      const item = items[i];
      const key = `${item.date.getFullYear()}-${item.date.getMonth()}`;
      if (key !== currentKey) {
        currentKey = key;
        grid = el('ul', { className: 'gallery__grid' });
        fragment.append(el('section', { className: 'gallery__group' }, [el('h3', { className: 'gallery__month', text: this.dates.monthYear(item.date) }), grid]));
      }
      grid.append(el('li', {}, [this.#renderThumb(item)]));
    }
    return fragment;
  }

  #renderThumb(item) {
    const { attachment } = item;
    const isVideo = attachment.type === MediaType.VIDEO;
    const label = `${isVideo ? 'Vídeo' : 'Foto'} de ${item.isOwn ? 'você' : item.sender}, ${this.dates.full(item.date)}`;

    const media = isVideo
      ? el('video', { attrs: { src: `${attachment.url}#t=0.1`, preload: 'metadata', muted: true, playsinline: true, tabindex: '-1' } })
      : el('img', { attrs: { src: attachment.url, alt: '', loading: 'lazy', decoding: 'async' } });

    return el('button', { className: `gallery__thumb${isVideo ? ' gallery__thumb--video' : ''}`, dataset: { messageId: item.id }, attrs: { type: 'button', 'aria-label': label, title: label } }, [
      media,
      isVideo ? el('span', { className: 'gallery__badge', html: Icons.svg('play', 18) }) : null,
    ]);
  }

  #renderEmpty() {
    return el('div', { className: 'gallery__empty' }, [el('span', { html: Icons.svg('gallery', 56) }), el('p', { text: 'Nenhuma foto ou vídeo nesta conversa.' })]);
  }
}
