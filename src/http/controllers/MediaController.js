/**
 * Entrega dos arquivos de mídia (/media/:chatId/:fileName).
 * res.sendFile já trata Range (necessário para áudio/vídeo), ETag e cache.
 */
export class MediaController {
  /**
   * @param {Object} deps
   * @param {import('../../services/MediaService.js').MediaService} deps.mediaService
   * @param {string|number} deps.maxAge ex.: "1d"
   */
  constructor({ mediaService, maxAge }) {
    this.mediaService = mediaService;
    this.maxAge = maxAge;
  }

  /** GET /media/:chatId/:fileName */
  async show(req, res) {
    const { root, fileName } = await this.mediaService.resolve(req.params.chatId, req.params.fileName);
    await new Promise((resolve, reject) => {
      // "root" restringe a leitura à pasta da conversa.
      res.sendFile(fileName, { root, dotfiles: 'deny', maxAge: this.maxAge }, (error) => {
        // Cliente que cancelou no meio (ex.: pulou o vídeo) não é erro do servidor.
        if (!error || res.headersSent) resolve();
        else reject(error);
      });
    });
  }
}
