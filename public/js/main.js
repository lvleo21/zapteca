import { App } from './App.js';
import { ChatApi } from './api/ChatApi.js';
import { HttpClient } from './api/HttpClient.js';
import { EmptyState } from './components/EmptyState.js';
import { ClientConfig } from './config.js';
import { ChatService } from './services/ChatService.js';
import { el } from './utils/dom.js';

/**
 * Ponto de entrada do frontend: monta as dependências, carrega
 * configurações e conversas, e inicia a aplicação.
 */
async function bootstrap() {
  const root = document.getElementById('app');
  const chatService = new ChatService(new ChatApi(new HttpClient()));

  try {
    const [settings, chats] = await Promise.all([chatService.getSettings(), chatService.listChats()]);
    new App({ root, chatService, settings, chats, config: ClientConfig }).start();
  } catch (error) {
    console.error(error);
    root.replaceChildren(
      el('div', { className: 'fatal-error' }, [
        EmptyState.create({
          icon: 'alert',
          tone: 'error',
          title: 'O Zapteca não conseguiu carregar',
          description: `Verifique se o servidor está rodando e tente de novo. (${error.message})`,
          actions: [{ label: 'Tentar de novo', icon: 'refresh', onClick: () => window.location.reload() }],
        }),
      ]),
    );
  }
}

bootstrap();
