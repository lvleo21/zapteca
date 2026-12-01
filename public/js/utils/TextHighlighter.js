import { findAll, foldChar } from '/shared/text/fold.js';

const MARK_CLASS = 'search-mark';

/**
 * Destaca ocorrências de um termo no DOM com <mark>, sem diferenciar
 * maiúsculas/acentos. Usa a mesma "dobra" do servidor, então o que é
 * destacado bate com o que foi contado na busca.
 */
export class TextHighlighter {
  /**
   * Envolve cada ocorrência em <mark class="search-mark" data-nth="N">.
   * Uma ocorrência que atravessa elementos (ex.: negrito) vira várias
   * <mark> com o mesmo data-nth.
   *
   * @param {Element} root
   * @param {string} foldedQuery termo já dobrado
   * @returns {number} quantidade de ocorrências
   */
  static highlight(root, foldedQuery) {
    const { folded, map } = TextHighlighter.#indexTextNodes(root);
    const positions = findAll(folded, foldedQuery);

    // Coleta os trechos por nó antes de alterar o DOM.
    const segments = [];
    positions.forEach((pos, nth) => {
      let current = null;
      for (let i = pos; i < pos + foldedQuery.length; i += 1) {
        const { node, start, end } = map[i];
        if (current && current.node === node) {
          current.end = Math.max(current.end, end);
        } else {
          current = { node, start, end, nth };
          segments.push(current);
        }
      }
    });

    // De trás para frente: splitText mantém o início do nó original
    // intacto, então os trechos anteriores continuam válidos.
    for (let i = segments.length - 1; i >= 0; i -= 1) {
      const { node, start, end, nth } = segments[i];
      const target = node.splitText(start);
      target.splitText(end - start);
      const mark = document.createElement('mark');
      mark.className = MARK_CLASS;
      mark.dataset.nth = String(nth);
      target.replaceWith(mark);
      mark.append(target);
    }

    return positions.length;
  }

  /** Remove os destaques mantendo o texto. */
  static clear(root) {
    const marks = root.querySelectorAll(`mark.${MARK_CLASS}`);
    if (!marks.length) return;
    const parents = new Set();
    marks.forEach((mark) => {
      parents.add(mark.parentNode);
      mark.replaceWith(...mark.childNodes);
    });
    parents.forEach((parent) => parent.normalize());
  }

  /**
   * Texto dobrado de todos os nós de texto + mapa de cada unidade do
   * texto dobrado para o nó e o intervalo original.
   */
  static #indexTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const map = [];
    let folded = '';

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      let offset = 0;
      for (const char of node.data) {
        const piece = foldChar(char);
        for (let k = 0; k < piece.length; k += 1) map.push({ node, start: offset, end: offset + char.length });
        folded += piece;
        offset += char.length;
      }
    }
    return { folded, map };
  }
}
