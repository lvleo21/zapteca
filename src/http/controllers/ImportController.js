import { QueryParams } from '../validation/QueryParams.js';

/**
 * Importação de conversas pelo navegador (POST /api/imports).
 * Os arquivos já chegam gravados numa pasta temporária (ver importUpload).
 */
export class ImportController {
  /**
   * @param {Object} deps
   * @param {import('../../services/ImportService.js').ImportService} deps.importService
   * @param {import('../presenters/ChatPresenter.js').ChatPresenter} deps.presenter
   */
  constructor({ importService, presenter }) {
    this.importService = importService;
    this.presenter = presenter;
  }

  /** POST /api/imports (multipart: folderName + files[]) */
  async create(req, res) {
    const folderName = QueryParams.string(req.body?.folderName, { name: 'folderName' });
    const chat = await this.importService.finalize({
      stagingDir: req.importStaging,
      folderName,
      fileNames: (req.files ?? []).map((file) => file.filename),
    });
    res.status(201).json({ data: this.presenter.summary(chat) });
  }
}
