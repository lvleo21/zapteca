import { MediaType } from '#shared/constants.js';

/** Prefixos usados pelo WhatsApp no nome dos arquivos exportados. */
const PREFIX_TO_TYPE = {
  IMG: MediaType.IMAGE,
  PTT: MediaType.VOICE,
  AUD: MediaType.AUDIO,
  VID: MediaType.VIDEO,
  STK: MediaType.STICKER,
  DOC: MediaType.DOCUMENT,
};

const EXTENSION_TO_TYPE = {
  jpg: MediaType.IMAGE,
  jpeg: MediaType.IMAGE,
  png: MediaType.IMAGE,
  gif: MediaType.IMAGE,
  webp: MediaType.IMAGE,
  mp4: MediaType.VIDEO,
  mov: MediaType.VIDEO,
  '3gp': MediaType.VIDEO,
  webm: MediaType.VIDEO,
  opus: MediaType.AUDIO,
  ogg: MediaType.AUDIO,
  mp3: MediaType.AUDIO,
  m4a: MediaType.AUDIO,
  aac: MediaType.AUDIO,
  wav: MediaType.AUDIO,
};

const PREVIEW_LABELS = {
  [MediaType.IMAGE]: { icon: '📷', label: 'Foto' },
  [MediaType.VOICE]: { icon: '🎤', label: 'Mensagem de voz' },
  [MediaType.AUDIO]: { icon: '🎵', label: 'Áudio' },
  [MediaType.VIDEO]: { icon: '🎥', label: 'Vídeo' },
  [MediaType.STICKER]: { icon: '💟', label: 'Figurinha' },
  [MediaType.DOCUMENT]: { icon: '📄', label: 'Documento' },
};

/**
 * Mídia anexada a uma mensagem. Conhece apenas o nome do arquivo e o tipo;
 * como ela é servida (URL) é responsabilidade da camada HTTP.
 */
export class Attachment {
  /** @param {{fileName: string, type: string}} props */
  constructor({ fileName, type }) {
    this.fileName = fileName;
    this.type = type;
    Object.freeze(this);
  }

  /** @param {string} fileName ex.: "IMG-20250411-WA0136.jpg" */
  static fromFileName(fileName) {
    const prefix = fileName.split('-')[0].toUpperCase();
    const extension = fileName.split('.').pop().toLowerCase();
    const type = PREFIX_TO_TYPE[prefix] || EXTENSION_TO_TYPE[extension] || MediaType.DOCUMENT;
    return new Attachment({ fileName, type });
  }

  get icon() {
    return PREVIEW_LABELS[this.type].icon;
  }

  /** "📷 Foto" */
  get previewLabel() {
    const { icon, label } = PREVIEW_LABELS[this.type];
    return `${icon} ${label}`;
  }
}
