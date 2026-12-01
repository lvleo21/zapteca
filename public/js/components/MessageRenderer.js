import { MediaType, MessageKind } from '/shared/constants.js';
import { TextFormatter } from '/shared/text/TextFormatter.js';
import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';
import { AudioPlayer } from './AudioPlayer.js';

/**
 * Transforma mensagens em elementos <li> da conversa.
 */
export class MessageRenderer {
  /** @param {{dates: import('../utils/DateFormatter.js').DateFormatter}} deps */
  constructor({ dates }) {
    this.dates = dates;
  }

  /** Separador de data ("Hoje", "Ontem", "12/05/2025"). */
  renderDateSeparator(date) {
    return el('li', { className: 'date-separator', attrs: { role: 'separator' } }, [
      el('span', { className: 'date-separator__label', text: this.dates.relativeDay(date), attrs: { title: this.dates.long(date) } }),
    ]);
  }

  /**
   * @param {import('../models/Message.js').Message} message
   * @returns {HTMLLIElement}
   */
  render(message) {
    if (message.isSystem) return this.#renderSystem(message);

    const isSticker = message.attachment?.type === MediaType.STICKER;
    const classes = [
      'message',
      message.isOwn ? 'message--out' : 'message--in',
      !message.continuesGroup && 'message--first',
      isSticker && 'message--sticker',
    ].filter(Boolean);

    return el('li', { className: classes.join(' '), dataset: { messageId: message.id } }, [this.#renderBubble(message)]);
  }

  #renderSystem(message) {
    const isNotice = message.text.startsWith('🔒');
    return el('li', { className: `system-message${isNotice ? ' system-message--notice' : ''}` }, [
      el('span', { className: 'system-message__text', text: message.text }),
    ]);
  }

  #renderBubble(message) {
    const bubble = el('div', {
      className: `bubble${message.isEdited ? ' bubble--edited' : ''}`,
      attrs: { title: this.dates.full(message.date) },
    });

    switch (message.kind) {
      case MessageKind.DELETED:
        bubble.append(this.#renderNotice('ban', message.isOwn ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada'));
        break;
      case MessageKind.OMITTED:
        bubble.append(this.#renderNotice('imageOff', 'Conteúdo não incluído na exportação'));
        break;
      case MessageKind.MEDIA:
        this.#appendMedia(bubble, message);
        break;
      default:
        bubble.append(this.#renderText(message.text));
    }

    bubble.append(this.#renderMeta(message));
    return bubble;
  }

  #appendMedia(bubble, message) {
    bubble.classList.add(`bubble--${message.attachment.type}`);
    bubble.append(this.#renderAttachment(message));

    if (message.hasText) bubble.append(this.#renderText(message.text));
    else bubble.classList.add('bubble--media-only');
  }

  #renderAttachment(message) {
    const { attachment } = message;
    switch (attachment.type) {
      case MediaType.IMAGE:
        return this.#renderImage(message);
      case MediaType.STICKER:
        return el('img', { className: 'media media--sticker', attrs: { src: attachment.url, alt: 'Figurinha', loading: 'lazy', decoding: 'async' } });
      case MediaType.VIDEO:
        return el('video', { className: 'media media--video', attrs: { src: `${attachment.url}#t=0.1`, controls: true, preload: 'metadata', playsinline: true } });
      case MediaType.VOICE:
      case MediaType.AUDIO:
        return new AudioPlayer({ src: attachment.url, sender: message.sender, isVoice: attachment.type === MediaType.VOICE }).element;
      default:
        return el('a', { className: 'media media--document', attrs: { href: attachment.url, target: '_blank', rel: 'noopener' } }, [
          el('span', { html: Icons.svg('file', 28) }),
          el('span', { className: 'media__filename', text: attachment.fileName }),
        ]);
    }
  }

  #renderImage(message) {
    const img = el('img', {
      attrs: { src: message.attachment.url, alt: message.hasText ? message.firstLine : 'Foto', loading: 'lazy', decoding: 'async' },
    });
    img.addEventListener('error', () => img.parentElement?.classList.add('media--broken'), { once: true });

    return el(
      'button',
      { className: 'media media--image', dataset: { action: 'open-media', messageId: message.id }, attrs: { type: 'button', 'aria-label': 'Abrir foto' } },
      [img],
    );
  }

  #renderText(text) {
    const isJumbo = TextFormatter.isEmojiOnly(text);
    return el('div', {
      className: `bubble__text${isJumbo ? ' bubble__text--jumbo' : ''}`,
      html: `${TextFormatter.toHtml(text)}<span class="bubble__spacer" aria-hidden="true"></span>`,
    });
  }

  #renderNotice(icon, text) {
    return el('div', { className: 'bubble__text bubble__text--notice' }, [
      el('span', { className: 'bubble__notice-icon', html: Icons.svg(icon, 16) }),
      text,
      el('span', { className: 'bubble__spacer', attrs: { 'aria-hidden': 'true' } }),
    ]);
  }

  #renderMeta(message) {
    return el('span', { className: 'bubble__meta' }, [
      message.isEdited ? el('span', { className: 'bubble__edited', text: 'Editada' }) : null,
      el('time', { attrs: { datetime: message.date.toISOString() }, text: this.dates.time(message.date) }),
      message.isOwn && message.kind !== MessageKind.DELETED
        ? el('span', { className: 'bubble__ticks', html: Icons.svg('doubleCheck', 16), attrs: { 'aria-label': 'Lida' } })
        : null,
    ]);
  }
}
