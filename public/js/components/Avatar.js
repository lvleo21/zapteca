import { el } from '../utils/dom.js';

/**
 * Avatar circular com as iniciais do nome e cor derivada do próprio nome.
 */
export class Avatar {
  static initials(name) {
    const words = (name || '?').trim().split(/\s+/).filter(Boolean);
    const first = words[0] ? words[0][0] : '?';
    const last = words.length > 1 ? words[words.length - 1][0] : '';
    return (first + last).toUpperCase();
  }

  static hue(name) {
    let hash = 0;
    for (const char of name || '') hash = (hash * 31 + char.codePointAt(0)) % 360;
    return hash;
  }

  /**
   * @param {string} name
   * @param {number} [size=40]
   * @returns {HTMLElement}
   */
  static create(name, size = 40) {
    const node = el('span', {
      className: 'avatar',
      text: Avatar.initials(name),
      attrs: { 'aria-hidden': 'true', title: name },
    });
    node.style.setProperty('--avatar-size', `${size}px`);
    node.style.setProperty('--avatar-hue', Avatar.hue(name));
    return node;
  }
}

