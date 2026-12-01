import { QueryParams } from '../validation/QueryParams.js';

/** Maior página aceita em ?limit= na busca global. */
export const MAX_SEARCH_PAGE_SIZE = 200;

/**
 * Busca global em todas as conversas (/api/search).
 */
export class SearchController {
  /**
   * @param {Object} deps
   * @param {import('../../services/SearchService.js').SearchService} deps.searchService
   * @param {import('../presenters/ChatPresenter.js').ChatPresenter} deps.presenter
   * @param {number} deps.defaultPageSize
   */
  constructor({ searchService, presenter, defaultPageSize }) {
    this.searchService = searchService;
    this.presenter = presenter;
    this.defaultPageSize = defaultPageSize;
  }

  /** GET /api/search?q=&offset=&limit= */
  async index(req, res) {
    const rawQuery = QueryParams.string(req.query.q, { name: 'q', required: true });
    const offset = QueryParams.integer(req.query.offset, { name: 'offset', min: 0, defaultValue: 0 });
    const limit = QueryParams.integer(req.query.limit, { name: 'limit', min: 1, max: MAX_SEARCH_PAGE_SIZE, defaultValue: this.defaultPageSize });

    const result = await this.searchService.searchAll(rawQuery, { offset, limit });
    res.json({
      data: { query: result.query, results: result.hits.map((hit) => this.presenter.searchHit(hit)) },
      meta: {
        total: result.total,
        occurrences: result.occurrences,
        chats: result.chatCount,
        offset,
        limit,
        hasMore: offset + result.hits.length < result.total,
      },
    });
  }
}
