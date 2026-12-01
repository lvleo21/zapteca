import multer from 'multer';
import path from 'node:path';
import { AppError, ValidationError } from '../../core/errors.js';
import { ImportService } from '../../services/ImportService.js';

/** Campo multipart com os arquivos da pasta exportada. */
export const IMPORT_FILES_FIELD = 'files';

/**
 * Middlewares do upload de importação:
 * 1. cria uma pasta temporária para a requisição;
 * 2. grava os arquivos nela com nomes saneados (multer, nomes em UTF-8).
 *
 * @param {Object} options
 * @param {import('../../services/ImportService.js').ImportService} options.importService
 * @param {number} options.maxFileMb
 * @param {number} options.maxFiles
 * @returns {import('express').RequestHandler[]}
 */
export function importUpload({ importService, maxFileMb, maxFiles }) {
  const prepareStaging = async (req, res, next) => {
    req.importStaging = await importService.createStaging();
    next();
  };

  const storage = multer.diskStorage({
    destination: (req, file, callback) => callback(null, req.importStaging),
    filename: (req, file, callback) => {
      // Só o nome do arquivo: a pasta de destino é decidida pelo servidor.
      const baseName = path.posix.basename(file.originalname.replace(/\\/g, '/'));
      const safeName = ImportService.sanitizeName(baseName);
      if (!safeName || safeName !== baseName) {
        callback(new ValidationError(`Nome de arquivo inválido: "${baseName}".`));
      } else {
        callback(null, safeName);
      }
    },
  });

  const upload = multer({
    storage,
    defParamCharset: 'utf8',
    limits: { fileSize: maxFileMb * 1024 * 1024, files: maxFiles, fields: 10, fieldSize: 1024 },
  }).array(IMPORT_FILES_FIELD, maxFiles);

  return [prepareStaging, upload];
}

/**
 * Tratador de erro da rota de importação: descarta a pasta temporária e
 * converte erros do multer em respostas claras.
 *
 * @param {import('../../services/ImportService.js').ImportService} importService
 * @returns {import('express').ErrorRequestHandler}
 */
export function importUploadErrors(importService) {
  // Express identifica handlers de erro pela aridade 4.
  return async (error, req, res, next) => {
    await importService.discard(req.importStaging).catch(() => {});
    next(error instanceof multer.MulterError ? translateMulterError(error) : error);
  };
}

function translateMulterError(error) {
  switch (error.code) {
    case 'LIMIT_FILE_SIZE':
      return new AppError(`O arquivo "${error.field ?? ''}" passa do tamanho máximo permitido.`, { status: 413, code: 'FILE_TOO_LARGE' });
    case 'LIMIT_FILE_COUNT':
      return new AppError('A pasta tem arquivos demais para uma importação.', { status: 413, code: 'TOO_MANY_FILES' });
    default:
      return new ValidationError(`Envio inválido (${error.code}).`);
  }
}
