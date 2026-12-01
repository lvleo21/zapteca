/**
 * Descobre quem exportou as conversas (o "dono", cujas mensagens aparecem
 * à direita) sem depender de configuração.
 *
 * Sinais, em ordem de força:
 * 1. "You deleted this message": o WhatsApp só grava esse texto para
 *    mensagens apagadas pelo próprio dono do celular.
 * 2. Presença: o dono participa de todas as conversas exportadas. Conta-se
 *    em quantas conversas cada remetente aparece, ignorando o contato que
 *    dá nome à conversa (nas conversas individuais o título é o contato).
 *
 * Empate no topo = sem certeza: retorna null.
 */
const MESSAGE_HEADER = /^\d{1,2}\/\d{1,2}\/\d{2,4}, \d{1,2}:\d{2} - ([^:\n]+): ?(.*)$/;
const DELETED_BY_OWNER = 'You deleted this message';

export class OwnerDetector {
  /**
   * @param {Array<{title: string, text: string}>} chats
   * @returns {string|null}
   */
  detect(chats) {
    const deletions = new Map();
    const presence = new Map();

    for (const { title, text } of chats) {
      const senders = new Set();
      for (const line of text.split(/\r?\n/)) {
        const match = MESSAGE_HEADER.exec(line);
        if (!match) continue;
        const [, sender, content] = match;
        senders.add(sender);
        if (content.trimEnd() === DELETED_BY_OWNER) OwnerDetector.#increment(deletions, sender);
      }
      for (const sender of senders) {
        if (sender !== title) OwnerDetector.#increment(presence, sender);
      }
    }

    return OwnerDetector.#leader(deletions) ?? OwnerDetector.#leader(presence);
  }

  static #increment(map, key) {
    map.set(key, (map.get(key) ?? 0) + 1);
  }

  /** Chave com a maior contagem, ou null se não houver ou se houver empate. */
  static #leader(map) {
    const ranked = [...map.entries()].sort((a, b) => b[1] - a[1]);
    if (!ranked.length || (ranked[1] && ranked[1][1] === ranked[0][1])) return null;
    return ranked[0][0];
  }
}
