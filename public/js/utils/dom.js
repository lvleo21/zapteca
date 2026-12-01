/**
 * Pequenos utilitários para criação de elementos DOM.
 */

/**
 * Cria um elemento HTML de forma declarativa.
 *
 * @param {string} tag
 * @param {{className?: string, attrs?: Object, dataset?: Object, text?: string, html?: string, on?: Object}} [options]
 * @param {Array<Node|string|null|false>|Node|string} [children]
 * @returns {HTMLElement}
 */
export function el(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  const { className, attrs, dataset, text, html, on } = options;

  if (className) node.className = className;
  if (dataset) Object.assign(node.dataset, dataset);
  if (text !== undefined) node.textContent = text;
  if (html !== undefined) node.innerHTML = html;

  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }

  if (on) {
    for (const [event, handler] of Object.entries(on)) node.addEventListener(event, handler);
  }

  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  return node;
}

/**
 * Mapeia elementos marcados com data-ref dentro de uma raiz.
 * @param {ParentNode} root
 * @returns {Object<string, HTMLElement>}
 */
export function refs(root) {
  const map = {};
  root.querySelectorAll('[data-ref]').forEach((node) => {
    map[node.dataset.ref] = node;
  });
  return map;
}
