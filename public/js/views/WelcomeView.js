import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';

const plural = (count, singular, pluralForm) => `${count.toLocaleString('pt-BR')} ${count === 1 ? singular : pluralForm}`;

/** Passos para exportar uma conversa e trazê-la para o Zapteca. */
const IMPORT_STEPS = [
  ['No WhatsApp, abra a conversa e toque em ', el('strong', { text: '⋮ › Mais › Exportar conversa' }), '. No iPhone, toque no nome do contato e em ', el('strong', { text: 'Exportar conversa' }), '.'],
  ['Escolha ', el('strong', { text: 'Incluir mídia' }), ' para trazer fotos, vídeos e áudios.'],
  ['Descompacte o arquivo .zip que o WhatsApp gerou.'],
  ['Clique em ', el('strong', { text: 'Importar conversa' }), ' e escolha a pasta descompactada. Se preferir, copie a pasta para ', el('code', { text: 'data/' }), ' e ela aparece aqui sozinha.'],
];

/**
 * Painel exibido quando nenhuma conversa está aberta.
 * - Com conversas: boas-vindas com os números do acervo.
 * - Sem conversas: passo a passo para importar a primeira.
 */
export class WelcomeView {
  /**
   * @param {HTMLElement} root contêiner do painel vazio
   * @param {{onImport: () => void}} actions
   */
  constructor(root, { onImport }) {
    this.root = root;
    this.onImport = onImport;
  }

  /** @param {import('../models/ChatSummary.js').ChatSummary[]} chats */
  render(chats) {
    this.root.replaceChildren(chats.length ? this.#renderWelcome(chats) : this.#renderOnboarding());
  }

  #renderWelcome(chats) {
    const totals = chats.reduce(
      (sum, chat) => ({
        messages: sum.messages + chat.messageCount,
        images: sum.images + chat.media.images,
        videos: sum.videos + chat.media.videos,
      }),
      { messages: 0, images: 0, videos: 0 },
    );

    // Fotos e vídeos só aparecem se existirem ("0 vídeos" não informa nada).
    const stats = [
      plural(chats.length, 'conversa', 'conversas'),
      plural(totals.messages, 'mensagem', 'mensagens'),
      totals.images && plural(totals.images, 'foto', 'fotos'),
      totals.videos && plural(totals.videos, 'vídeo', 'vídeos'),
    ].filter(Boolean);

    return el('div', { className: 'welcome' }, [
      this.#renderBrand(),
      el('p', { className: 'welcome__tagline', text: 'Seu acervo de conversas do WhatsApp' }),
      el('ul', { className: 'welcome__stats', attrs: { 'aria-label': 'Resumo do acervo' } }, stats.map((text) => el('li', { className: 'welcome__stat', text }))),
      el('p', { className: 'welcome__hint', text: 'Escolha uma conversa ao lado para começar.' }),
      this.#renderPrivacyNote(),
    ]);
  }

  #renderOnboarding() {
    return el('div', { className: 'welcome welcome--onboarding' }, [
      this.#renderBrand(),
      el('h2', { className: 'welcome__title', text: 'Seu acervo está vazio' }),
      el('p', { className: 'welcome__tagline', text: 'Traga sua primeira conversa do WhatsApp em quatro passos:' }),
      el(
        'ol',
        { className: 'onboarding' },
        IMPORT_STEPS.map((parts, index) =>
          el('li', { className: 'onboarding__step' }, [
            el('span', { className: 'onboarding__number', text: String(index + 1), attrs: { 'aria-hidden': 'true' } }),
            el('span', { className: 'onboarding__text' }, parts.map((part) => (part instanceof Node ? part.cloneNode(true) : part))),
          ]),
        ),
      ),
      el('button', { className: 'btn btn--gel welcome__import', attrs: { type: 'button' }, on: { click: () => this.onImport() } }, [
        el('span', { html: Icons.svg('upload', 18) }),
        'Importar conversa',
      ]),
      el('p', { className: 'welcome__note', text: 'Por enquanto, o Zapteca lê exportações feitas com o WhatsApp configurado em inglês.' }),
      el('p', { className: 'live-status', attrs: { role: 'status' } }, [el('span', { className: 'live-status__dot', attrs: { 'aria-hidden': 'true' } }), 'Procurando conversas em data/…']),
    ]);
  }

  #renderBrand() {
    return el('div', { className: 'welcome__brand' }, [
      el('span', { className: 'brand-mark brand-mark--lg', text: 'Z', attrs: { 'aria-hidden': 'true' } }),
      el('h1', { className: 'welcome__name', text: 'Zapteca' }),
    ]);
  }

  #renderPrivacyNote() {
    return el('p', { className: 'welcome__note welcome__note--privacy' }, [
      el('span', { html: Icons.svg('lock', 14) }),
      'Tudo fica no seu computador',
    ]);
  }
}
