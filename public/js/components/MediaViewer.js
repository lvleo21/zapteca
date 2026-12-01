import { MediaType } from '/shared/constants.js';
import { TextFormatter } from '/shared/text/TextFormatter.js';
import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';
import { AudioPlayer } from './AudioPlayer.js';
import { Avatar } from './Avatar.js';

/**
 * Visualizador de fotos e vídeos em tela cheia, com navegação entre as
 * mídias da conversa (setas do teclado, Esc para fechar).
 */
export class MediaViewer {
  /**
   * @param {HTMLElement} root contêiner vazio do visualizador
   * @param {{dates: import('../utils/DateFormatter.js').DateFormatter}} deps
   */
  constructor(root, { dates }) {
    this.root = root;
    this.dates = dates;
    /** @type {import('../models/Message.js').Message[]} */
    this.items = [];
    this.index = 0;
    this.returnFocus = null;
    this.onKeyDown = this.onKeyDown.bind(this);
    this.#build();
  }

  get isOpen() {
    return !this.root.hidden;
  }

  #build() {
    const iconButton = (icon, label, onClick, extraClass = '') =>
      el('button', {
        className: `icon-button viewer__button ${extraClass}`.trim(),
        attrs: { type: 'button', 'aria-label': label, title: label },
        html: Icons.svg(icon),
        on: { click: onClick },
      });

    this.avatarSlot = el('span', { className: 'viewer__avatar' });
    this.senderLabel = el('strong', { className: 'viewer__sender' });
    this.dateLabel = el('span', { className: 'viewer__date' });
    this.counter = el('span', { className: 'viewer__counter' });
    this.openLink = el('a', {
      className: 'icon-button viewer__button',
      attrs: { target: '_blank', rel: 'noopener', 'aria-label': 'Abrir original em nova aba', title: 'Abrir original' },
      html: Icons.svg('external'),
    });
    this.closeButton = iconButton('close', 'Fechar', () => this.close());

    this.image = el('img', { className: 'viewer__media', attrs: { alt: '' } });
    this.video = el('video', { className: 'viewer__media', attrs: { controls: true, playsinline: true, preload: 'metadata' } });
    this.caption = el('p', { className: 'viewer__caption' });
    this.prevButton = iconButton('chevronLeft', 'Mídia anterior', () => this.show(this.index - 1), 'viewer__nav viewer__nav--prev');
    this.nextButton = iconButton('chevronRight', 'Próxima mídia', () => this.show(this.index + 1), 'viewer__nav viewer__nav--next');

    const stage = el('div', { className: 'viewer__stage', on: { click: (e) => e.target === e.currentTarget && this.close() } }, [
      this.prevButton,
      this.image,
      this.video,
      this.nextButton,
    ]);

    this.root.className = 'viewer';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Visualizador de mídia');
    this.root.replaceChildren(
      el('header', { className: 'viewer__header' }, [
        this.avatarSlot,
        el('div', { className: 'viewer__info' }, [this.senderLabel, this.dateLabel]),
        this.counter,
        this.openLink,
        this.closeButton,
      ]),
      stage,
      this.caption,
    );
  }

  /**
   * @param {import('../models/Message.js').Message[]} items fotos e vídeos da conversa
   * @param {string} messageId mídia a exibir primeiro
   */
  open(items, messageId) {
    const index = items.findIndex((item) => item.id === messageId);
    if (index < 0) return;

    this.items = items;
    this.returnFocus = document.activeElement;
    this.root.hidden = false;
    // Fase de captura: trata as teclas antes de modais abertos por baixo (galeria).
    document.addEventListener('keydown', this.onKeyDown, true);
    AudioPlayer.stopCurrent();
    this.show(index);
    this.closeButton.focus();
  }

  close() {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.#resetMedia();
    document.removeEventListener('keydown', this.onKeyDown, true);
    this.returnFocus?.focus();
  }

  show(index) {
    if (index < 0 || index >= this.items.length) return;
    this.index = index;
    const message = this.items[index];
    const isVideo = message.attachment.type === MediaType.VIDEO;

    this.#resetMedia();
    this.image.hidden = isVideo;
    this.video.hidden = !isVideo;
    if (isVideo) {
      this.video.src = message.attachment.url;
      this.video.play().catch(() => {});
    } else {
      this.image.src = message.attachment.url;
      this.image.alt = message.hasText ? message.firstLine : 'Foto';
    }

    this.openLink.href = message.attachment.url;
    this.avatarSlot.replaceChildren(Avatar.create(message.sender, 40));
    this.senderLabel.textContent = message.isOwn ? 'Você' : message.sender;
    this.dateLabel.textContent = this.dates.full(message.date);
    this.counter.textContent = `${index + 1} de ${this.items.length}`;
    this.caption.innerHTML = message.hasText ? TextFormatter.toHtml(message.text) : '';
    this.caption.hidden = !message.hasText;
    this.prevButton.disabled = index === 0;
    this.nextButton.disabled = index === this.items.length - 1;
  }

  onKeyDown(event) {
    const actions = {
      Escape: () => this.close(),
      ArrowLeft: () => this.show(this.index - 1),
      ArrowRight: () => this.show(this.index + 1),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action();
  }

  #resetMedia() {
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.image.removeAttribute('src');
  }
}
