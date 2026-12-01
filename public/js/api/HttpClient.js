/**
 * Erro retornado pela API (corpo { error: { code, message } }).
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{status: number, code?: string}} info
   */
  constructor(message, { status, code }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Cliente HTTP mínimo para a API JSON do próprio servidor.
 */
export class HttpClient {
  /** @param {{baseUrl?: string}} [options] */
  constructor({ baseUrl = window.location.origin } = {}) {
    this.baseUrl = baseUrl;
  }

  /**
   * @param {string} path ex.: "/api/chats"
   * @param {{query?: Object<string, string|number|undefined>, signal?: AbortSignal}} [options]
   * @returns {Promise<any>} corpo JSON
   * @throws {ApiError|DOMException} DOMException "AbortError" se cancelada
   */
  async get(path, { query, signal } = {}) {
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(query || {})) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }

    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    const body = await response.json().catch(() => null);

    if (!response.ok) {
      throw new ApiError(body?.error?.message || `Erro HTTP ${response.status}`, { status: response.status, code: body?.error?.code });
    }
    return body;
  }

  /**
   * Envia um formulário multipart informando o progresso do envio
   * (fetch não expõe progresso de upload, por isso XMLHttpRequest).
   *
   * @param {string} path
   * @param {FormData} formData
   * @param {{onProgress?: (fraction: number) => void, signal?: AbortSignal}} [options]
   * @returns {Promise<any>} corpo JSON
   * @throws {ApiError|DOMException} DOMException "AbortError" se cancelada
   */
  upload(path, formData, { onProgress, signal } = {}) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', new URL(path, this.baseUrl));
      xhr.responseType = 'json';
      xhr.setRequestHeader('Accept', 'application/json');

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total);
      });
      xhr.addEventListener('load', () => {
        const body = xhr.response;
        if (xhr.status >= 200 && xhr.status < 300) resolve(body);
        else reject(new ApiError(body?.error?.message || `Erro HTTP ${xhr.status}`, { status: xhr.status, code: body?.error?.code }));
      });
      xhr.addEventListener('error', () => reject(new ApiError('Falha de conexão com o servidor.', { status: 0 })));
      xhr.addEventListener('abort', () => reject(new DOMException('Envio cancelado.', 'AbortError')));

      if (signal?.aborted) return reject(new DOMException('Envio cancelado.', 'AbortError'));
      signal?.addEventListener('abort', () => xhr.abort(), { once: true });
      xhr.send(formData);
    });
  }
}
