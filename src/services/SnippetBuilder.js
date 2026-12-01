import { foldWithMap } from '#shared/text/fold.js';

/** Segunda metade de um par substituto UTF-16 (ex.: parte de um emoji). */
const isLowSurrogate = (text, index) => {
  const code = text.charCodeAt(index);
  return code >= 0xdc00 && code <= 0xdfff;
};

/**
 * Recorta um trecho curto do texto em volta da primeira ocorrência do
 * termo, para exibir nos resultados da busca global.
 */
export class SnippetBuilder {
  /**
   * @param {{before?: number, after?: number}} [options] caracteres de contexto antes/depois da ocorrência
   */
  constructor({ before = 40, after = 100 } = {}) {
    this.before = before;
    this.after = after;
  }

  /**
   * @param {string} plainText texto visível da mensagem
   * @param {string} foldedQuery termo já dobrado
   * @returns {string} trecho em uma linha, com "…" onde houve corte
   */
  build(plainText, foldedQuery) {
    const flat = plainText.replace(/\s+/g, ' ').trim();
    const { folded, map } = foldWithMap(flat);
    const pos = foldedQuery ? folded.indexOf(foldedQuery) : -1;

    const matchStart = pos >= 0 ? map[pos].start : 0;
    const matchEnd = pos >= 0 ? map[pos + foldedQuery.length - 1].end : 0;

    let from = Math.max(0, matchStart - this.before);
    let to = Math.min(flat.length, matchEnd + this.after);

    // Se o corte cair no meio de uma palavra, avança/recua até um espaço
    // (sem partir emojis quando não houver espaço por perto).
    if (from > 0 && flat[from - 1] !== ' ') {
      const space = flat.indexOf(' ', from);
      if (space !== -1 && space < matchStart) from = space + 1;
      else if (isLowSurrogate(flat, from)) from += 1;
    }
    if (to < flat.length && flat[to] !== ' ') {
      const space = flat.lastIndexOf(' ', to);
      if (space > matchEnd) to = space;
      else if (isLowSurrogate(flat, to)) to += 1;
    }

    return `${from > 0 ? '… ' : ''}${flat.slice(from, to)}${to < flat.length ? ' …' : ''}`;
  }
}
