/**
 * Constantes compartilhadas entre servidor e navegador.
 */

/** Tipos de mídia anexada a uma mensagem. */
export const MediaType = Object.freeze({
  IMAGE: 'image',
  VOICE: 'voice',
  AUDIO: 'audio',
  VIDEO: 'video',
  STICKER: 'sticker',
  DOCUMENT: 'document',
});

/** Tipos de mídia exibidos na galeria e no visualizador. */
export const GALLERY_MEDIA_TYPES = Object.freeze([MediaType.IMAGE, MediaType.VIDEO]);

/** Natureza de uma mensagem do histórico. */
export const MessageKind = Object.freeze({
  SYSTEM: 'system',
  DELETED: 'deleted',
  OMITTED: 'omitted',
  MEDIA: 'media',
  TEXT: 'text',
});

/** Tipos de mensagem cujo texto (ou legenda) participa da busca. */
export const SEARCHABLE_KINDS = Object.freeze([MessageKind.TEXT, MessageKind.MEDIA]);
