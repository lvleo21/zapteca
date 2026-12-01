import { refs } from '../utils/dom.js';

const MESSAGE_TIMEOUT_MS = { success: 5000, info: 5000, error: 12000 };

/** Erro de seleção (pasta errada), com mensagem para a pessoa. */
class SelectionError extends Error {}

/**
 * Rodapé da barra lateral: importa a pasta de uma exportação do WhatsApp
 * para data/ no servidor, com validação local, progresso e cancelamento.
 */
export class ImportView {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.root rodapé com os data-ref
   * @param {import('../services/ChatService.js').ChatService} options.chatService
   * @param {(summary: import('../models/ChatSummary.js').ChatSummary) => void} options.onImported
   */
  constructor({ root, chatService, onImported }) {
    this.refs = refs(root);
    this.chatService = chatService;
    this.onImported = onImported;
    this.request = null;
    this.messageTimer = null;

    this.refs.button.addEventListener('click', () => this.open());
    this.refs.cancel.addEventListener('click', () => this.request?.abort());
    this.refs.input.addEventListener('change', () => this.#onSelect(this.refs.input.files));
    window.addEventListener('beforeunload', (event) => {
      if (this.isBusy) event.preventDefault();
    });
  }

  get isBusy() {
    return this.request !== null;
  }

  /** Abre o seletor de pastas do navegador. */
  open() {
    if (this.isBusy) return;
    this.refs.input.value = '';
    this.refs.input.click();
  }

  /**
   * Extrai da seleção a pasta da conversa: arquivos diretamente dentro da
   * pasta escolhida (ignorando ocultos e subpastas), com um único .txt.
   *
   * @param {FileList|File[]} fileList
   * @returns {{folderName: string, files: File[], totalBytes: number}}
   * @throws {SelectionError}
   */
  static collect(fileList) {
    const entries = [...fileList]
      .map((file) => ({ file, parts: (file.webkitRelativePath || file.name).split('/') }))
      .filter(({ parts }) => !parts.at(-1).startsWith('.'));

    const folderName = entries[0]?.parts.length > 1 ? entries[0].parts[0] : '';
    const files = entries.filter(({ parts }) => parts.length === 2).map(({ file }) => file);
    const textFiles = files.filter((file) => file.name.toLowerCase().endsWith('.txt'));

    if (!folderName) throw new SelectionError('Selecione uma pasta, não arquivos soltos.');
    if (!files.length) throw new SelectionError(`A pasta “${folderName}” está vazia.`);
    if (textFiles.length === 0) {
      throw new SelectionError(`A pasta “${folderName}” não tem o arquivo .txt da conversa. Escolha a pasta que veio dentro do .zip exportado.`);
    }
    if (textFiles.length > 1) throw new SelectionError(`A pasta “${folderName}” tem mais de um .txt. Escolha a pasta de uma única conversa.`);

    return { folderName, files, totalBytes: files.reduce((sum, file) => sum + file.size, 0) };
  }

  async #onSelect(fileList) {
    if (!fileList?.length) return;
    let selection;
    try {
      selection = ImportView.collect(fileList);
    } catch (error) {
      this.#showMessage(error.message, 'error');
      return;
    }
    await this.#upload(selection);
  }

  async #upload(selection) {
    const controller = new AbortController();
    this.request = controller;
    this.#setBusy(true, selection);
    this.#renderProgress(selection, 0);

    try {
      const summary = await this.chatService.importChat(selection, {
        signal: controller.signal,
        onProgress: (fraction) => this.#renderProgress(selection, fraction),
      });
      this.#showMessage(`“${summary.title}” foi importada.`, 'success');
      this.onImported(summary);
    } catch (error) {
      if (error.name === 'AbortError') this.#showMessage('Importação cancelada.', 'info');
      else this.#showMessage(error.message, 'error');
    } finally {
      this.request = null;
      this.#setBusy(false);
      this.refs.input.value = '';
    }
  }

  #setBusy(isBusy) {
    this.refs.button.hidden = isBusy;
    this.refs.progress.hidden = !isBusy;
    if (isBusy) this.#hideMessage();
  }

  #renderProgress({ folderName, totalBytes }, fraction) {
    const percent = Math.round(fraction * 100);
    const sent = ImportView.#formatBytes(totalBytes * fraction);
    // Upload completo, mas o servidor ainda valida e move a pasta.
    this.refs.progressLabel.textContent =
      fraction >= 1 ? `Organizando “${folderName}”…` : `Enviando “${folderName}” · ${percent}% (${sent} de ${ImportView.#formatBytes(totalBytes)})`;
    this.refs.bar.style.setProperty('--progress', `${percent}%`);
    this.refs.progress.setAttribute('aria-valuenow', String(percent));
  }

  #showMessage(text, tone) {
    clearTimeout(this.messageTimer);
    this.refs.message.textContent = text;
    this.refs.message.dataset.tone = tone;
    this.refs.message.hidden = false;
    this.messageTimer = setTimeout(() => this.#hideMessage(), MESSAGE_TIMEOUT_MS[tone]);
  }

  #hideMessage() {
    clearTimeout(this.messageTimer);
    this.refs.message.hidden = true;
  }

  static #formatBytes(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return `${value.toLocaleString('pt-BR', { maximumFractionDigits: unit > 1 ? 1 : 0 })} ${units[unit]}`;
  }
}
