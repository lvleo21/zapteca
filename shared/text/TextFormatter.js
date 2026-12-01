/**
 * Formatação do texto das mensagens no padrão do WhatsApp
 * (*negrito*, _itálico_, ~tachado~, ```mono```) e links.
 *
 * - toHtml: HTML seguro, usado pelo navegador para renderizar.
 * - toPlainText: o mesmo texto como aparece na tela (sem marcadores),
 *   usado pelo servidor para indexar a busca.
 *
 * As duas saídas usam as mesmas regras, então o textContent de
 * toHtml(x) é sempre igual a toPlainText(x).
 */

const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\s){1,24}$/u;
const HAS_PICTOGRAPH = /\p{Extended_Pictographic}/u;
const MAX_JUMBO_EMOJIS = 3;

const BOUNDARY_BEFORE = '(^|[\\s([{])';
const BOUNDARY_AFTER = '(?=$|[\\s.,!?:;)\\]}])';

function inlineRule(marker, tag) {
  const m = `\\${marker}`;
  return {
    pattern: new RegExp(`${BOUNDARY_BEFORE}${m}(\\S(?:[^${m}\\n]*?\\S)?)${m}${BOUNDARY_AFTER}`, 'gm'),
    html: `$1<${tag}>$2</${tag}>`,
    plain: '$1$2',
  };
}

/** Regras aplicadas em ordem. */
const RULES = [
  { pattern: /```([\s\S]+?)```/g, html: '<code>$1</code>', plain: '$1' },
  inlineRule('*', 'strong'),
  inlineRule('_', 'em'),
  inlineRule('~', 'del'),
];

export class TextFormatter {
  /** @param {string} text */
  static escape(text) {
    return text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
  }

  /**
   * @param {string} text texto bruto da mensagem
   * @returns {string} HTML seguro
   */
  static toHtml(text) {
    return TextFormatter.#transform(
      text,
      (url) => {
        const safe = TextFormatter.escape(url);
        return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${safe}</a>`;
      },
      (part) => TextFormatter.#applyRules(TextFormatter.escape(part), 'html'),
    );
  }

  /**
   * @param {string} text texto bruto da mensagem
   * @returns {string} texto visível, sem marcadores de formatação
   */
  static toPlainText(text) {
    return TextFormatter.#transform(
      text,
      (url) => url,
      (part) => TextFormatter.#applyRules(part, 'plain'),
    );
  }

  /** Mensagens compostas apenas por poucos emojis são exibidas grandes. */
  static isEmojiOnly(text) {
    const trimmed = text.trim();
    if (!trimmed || !HAS_PICTOGRAPH.test(trimmed) || /\d/.test(trimmed) || !EMOJI_ONLY.test(trimmed)) return false;
    const graphemes = [...new Intl.Segmenter().segment(trimmed.replace(/\s/g, ''))].length;
    return graphemes <= MAX_JUMBO_EMOJIS;
  }

  /**
   * Separa URLs do texto comum para que a formatação não seja aplicada
   * dentro de links (ex.: "_" em URLs).
   */
  static #transform(text, onUrl, onText) {
    return text
      .split(URL_PATTERN)
      .map((part, index) => (index % 2 === 1 ? onUrl(part) : onText(part)))
      .join('');
  }

  static #applyRules(text, output) {
    return RULES.reduce((result, rule) => result.replace(rule.pattern, rule[output]), text);
  }
}
