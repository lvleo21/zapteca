/**
 * Endpoints de infraestrutura e configuração pública do cliente.
 */
export class SystemController {
  /** @param {{config: import('../../config/AppConfig.js').AppConfig}} deps */
  constructor({ config }) {
    this.config = config;
  }

  /** GET /api/health */
  health(req, res) {
    res.json({ data: { status: 'ok', uptime: Math.round(process.uptime()) } });
  }

  /** GET /api/settings — apenas o que o frontend precisa saber. */
  settings(req, res) {
    const { pageSize, maxPageSize, searchMinLength, searchMaxLength } = this.config;
    res.json({ data: { pageSize, maxPageSize, search: { minLength: searchMinLength, maxLength: searchMaxLength } } });
  }
}
