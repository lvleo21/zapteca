import { Router } from 'express';
import { NotFoundError } from '../../core/errors.js';
import { importUpload, importUploadErrors } from '../middlewares/importUpload.js';

/** Liga um método de controller preservando o `this`. */
const action = (controller, method) => controller[method].bind(controller);

/** Identificadores aceitos nas URLs (slug gerado pelo scanner). */
const CHAT_ID = /^[a-z0-9-]+$/;

/**
 * Rotas da API JSON.
 * @param {Object} controllers
 * @param {import('../controllers/ChatController.js').ChatController} controllers.chatController
 * @param {import('../controllers/SearchController.js').SearchController} controllers.searchController
 * @param {import('../controllers/SystemController.js').SystemController} controllers.systemController
 * @param {import('../controllers/ImportController.js').ImportController} controllers.importController
 * @param {{importService: import('../../services/ImportService.js').ImportService, maxFileMb: number, maxFiles: number}} uploads
 */
export function createApiRouter({ chatController, searchController, systemController, importController }, uploads) {
  const router = Router();

  router.post('/imports', ...importUpload(uploads), action(importController, 'create'), importUploadErrors(uploads.importService));

  router.get('/health', action(systemController, 'health'));
  router.get('/settings', action(systemController, 'settings'));
  router.get('/search', action(searchController, 'index'));

  router.param('chatId', rejectInvalidChatId);
  router.get('/chats', action(chatController, 'index'));
  router.get('/chats/:chatId', action(chatController, 'show'));
  router.get('/chats/:chatId/messages', action(chatController, 'messages'));
  router.get('/chats/:chatId/media', action(chatController, 'gallery'));
  router.get('/chats/:chatId/search', action(chatController, 'search'));

  return router;
}

/**
 * Rotas dos arquivos de mídia.
 * @param {{mediaController: import('../controllers/MediaController.js').MediaController}} controllers
 */
export function createMediaRouter({ mediaController }) {
  const router = Router();
  router.param('chatId', rejectInvalidChatId);
  router.get('/:chatId/:fileName', action(mediaController, 'show'));
  return router;
}

/** Ids fora do formato nunca existem: responde 404 sem consultar o repositório. */
function rejectInvalidChatId(req, res, next, chatId) {
  if (CHAT_ID.test(chatId)) next();
  else next(new NotFoundError(`Conversa "${chatId}" não encontrada.`));
}
