import fs from 'node:fs/promises';
import path from 'node:path';

const TITLE_PREFIX = /^WhatsApp Chat with /i;
const NONSPACING_MARKS = /\p{Mn}/gu;

/**
 * @typedef {Object} ChatSource
 * @property {string} id identificador estável usado nas URLs
 * @property {string} title nome exibido
 * @property {string} folderPath caminho absoluto da pasta
 * @property {string} textPath caminho absoluto do .txt
 */

/**
 * Descobre as conversas dentro do diretório de dados: cada subpasta que
 * contenha um .txt é uma exportação.
 */
export class ChatSourceScanner {
  /** @param {{dataDir: string}} options */
  constructor({ dataDir }) {
    this.dataDir = dataDir;
  }

  /** @returns {Promise<ChatSource[]>} ordenadas pelo nome da pasta */
  async scan() {
    const entries = await this.#readDir(this.dataDir);
    const folders = entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));

    const usedIds = new Set();
    const sources = [];

    for (const folderName of folders) {
      const folderPath = path.join(this.dataDir, folderName);
      const textFile = (await this.#readDir(folderPath)).find((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.txt'));
      if (!textFile) continue;

      const title = folderName.replace(TITLE_PREFIX, '').trim() || folderName;
      sources.push({
        id: ChatSourceScanner.#uniqueId(ChatSourceScanner.slugify(title), usedIds),
        title,
        folderPath,
        textPath: path.join(folderPath, textFile.name),
      });
    }
    return sources;
  }

  /** "Loja do João" → "loja-do-joao" */
  static slugify(value) {
    return (
      value
        .normalize('NFD')
        .replace(NONSPACING_MARKS, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'chat'
    );
  }

  static #uniqueId(base, used) {
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);
    return id;
  }

  async #readDir(dir) {
    try {
      return await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }
}
