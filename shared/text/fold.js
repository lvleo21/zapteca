/**
 * "Dobra" de texto para busca: sem acentos e em minúsculas.
 *
 * O servidor usa estas funções para contar ocorrências e o navegador
 * para destacá-las, então os dois sempre concordam.
 */

const NONSPACING_MARKS = /\p{Mn}/gu;

/**
 * "Ç" → "c". Pode gerar 0, 1 ou mais caracteres.
 * @param {string} char
 */
export function foldChar(char) {
  return char.normalize('NFD').replace(NONSPACING_MARKS, '').toLowerCase();
}

/** @param {string} text */
export function fold(text) {
  let result = '';
  for (const char of text) result += foldChar(char);
  return result;
}

/**
 * Texto dobrado + mapa de cada unidade dele para o intervalo [start, end)
 * correspondente no texto original. Necessário porque a dobra pode mudar
 * o comprimento (ex.: "İ" → "i̇").
 * @param {string} text
 * @returns {{folded: string, map: Array<{start: number, end: number}>}}
 */
export function foldWithMap(text) {
  const map = [];
  let folded = '';
  let offset = 0;
  for (const char of text) {
    const piece = foldChar(char);
    for (let k = 0; k < piece.length; k += 1) map.push({ start: offset, end: offset + char.length });
    folded += piece;
    offset += char.length;
  }
  return { folded, map };
}

/**
 * Posições (não sobrepostas) do termo dentro de um texto já dobrado.
 * @param {string} foldedText
 * @param {string} foldedQuery
 * @returns {number[]}
 */
export function findAll(foldedText, foldedQuery) {
  const positions = [];
  if (!foldedQuery) return positions;
  for (let pos = foldedText.indexOf(foldedQuery); pos !== -1; pos = foldedText.indexOf(foldedQuery, pos + foldedQuery.length)) {
    positions.push(pos);
  }
  return positions;
}
