/**
 * Configurações exclusivas do cliente. O que depende do servidor
 * (tamanho de página, limites de busca, dono) vem de GET /api/settings.
 */
export const ClientConfig = Object.freeze({
  locale: 'pt-BR',
  /** Espera após a última tecla antes de buscar na conversa (ms). */
  searchDebounceMs: 300,
});
