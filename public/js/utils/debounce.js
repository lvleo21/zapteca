/**
 * Adia a execução de uma função até que ela pare de ser chamada por `wait` ms.
 *
 * @template {(...args: any[]) => void} F
 * @param {F} fn
 * @param {number} wait milissegundos
 * @returns {F & {cancel: () => void}}
 */
export function debounce(fn, wait) {
  let timer = null;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, wait);
  };
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return debounced;
}
