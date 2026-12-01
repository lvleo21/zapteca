# Zapteca

O WhatsApp exporta suas conversas, mas não ajuda em nada a ler o que foi exportado. Você recebe um `.txt` com milhares de linhas e uma pasta com centenas de fotos e áudios chamados `IMG-20250411-WA0136.jpg` e `PTT-20250412-WA0013.opus`, e o texto só cita o nome de cada arquivo. O Zapteca junta as duas coisas e mostra o histórico do jeito que ele era no celular, com busca e galeria.

## Por que eu fiz isso

Coleciono miniaturas, e muita compra acontece pelo WhatsApp: pré-venda, foto do carrinho, combinação de frete, comprovante. Quando exportei um ano e meio de conversa com um vendedor, recebi um `.txt` de 4.654 linhas e quase mil arquivos soltos. Para ver uma foto, eu abria o texto, copiava o nome do arquivo e ia caçar na pasta. Para ouvir um áudio, a mesma coisa.

Eu queria abrir aquilo como eu lembrava: balões, a foto no lugar em que foi mandada, o áudio tocando dentro da conversa. Comecei com uma página HTML que lia o arquivo exportado. Depois vieram a busca, a galeria, um servidor em Express e um visual de virada de milênio. O nome junta "zap", como muita gente chama o WhatsApp por aqui, com o "-teca" de biblioteca.

## O que ele faz

- Mostra cada conversa como no WhatsApp, com horários, mensagens editadas e apagadas, figurinhas, fotos, vídeos e áudios no ponto em que foram enviados.
- Busca em todas as conversas ao mesmo tempo. Clicar num resultado abre a conversa já na mensagem, com o termo destacado, e as setas levam à ocorrência anterior ou à próxima. "preco" encontra "Preço".
- Junta as fotos e os vídeos de cada conversa numa galeria separada por mês, com visualizador em tela cheia.
- Importa uma conversa pelo navegador: você escolhe a pasta exportada e ela entra no acervo. Copiar a pasta para `data/` também funciona, e a conversa aparece sem reiniciar nada.
- Descobre sozinho quem exportou as conversas e põe as mensagens dessa pessoa à direita.
- Roda no seu computador. Por padrão, o servidor só aceita conexões da própria máquina, e a página não chama nenhum serviço externo.
- Com 4 conversas, 84 mil mensagens e quase 13 mil fotos no acervo, cada busca responde em poucos milissegundos.
- Funciona no celular e tem tema escuro. O visual segue o design system [Y2K Futurism](https://designmd.app/library/y2k-futurism), com cromados, gel e bolhas.

Feito com Node.js e Express 5 no servidor e JavaScript puro no navegador (ES modules, sem framework e sem etapa de build). Os testes usam `node:test` e Supertest. Construído com o Claude Code.

## Veja funcionando

Nomes, mensagens e fotos aparecem desfocados nas imagens para proteger quem está nas conversas.

### No computador

![Busca por "frete" em todas as conversas, abertura da conversa na mensagem encontrada, navegação entre ocorrências e galeria de fotos](docs/media/demo-desktop.gif)

<table>
  <tr>
    <td><img src="docs/media/desktop-welcome.png" alt="Tela inicial com o resumo do acervo: conversas, mensagens, fotos e vídeos" /></td>
    <td><img src="docs/media/desktop-chat.png" alt="Conversa aberta com fotos, mensagens de voz e separadores de data" /></td>
  </tr>
  <tr>
    <td><img src="docs/media/desktop-search.png" alt="Resultados da busca em todas as conversas e a conversa aberta na ocorrência destacada" /></td>
    <td><img src="docs/media/desktop-gallery.png" alt="Galeria com as fotos e vídeos da conversa agrupados por mês" /></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/media/desktop-chat-dark.png" alt="A mesma conversa no tema escuro" /></td>
  </tr>
</table>

### No celular

<p>
  <img src="docs/media/demo-mobile.gif" alt="Abrindo uma conversa no celular, rolando o histórico e abrindo a galeria" width="300" />
</p>

![Lista de conversas, conversa aberta e busca no celular](docs/media/mobile.png)

## Como usar

Requisitos: Node.js 22.9+ e Yarn 4.

```bash
yarn install
yarn dev        # desenvolvimento, reinicia ao editar src/ ou shared/
yarn start      # produção
yarn test       # testes unitários e de integração
```

Abra http://127.0.0.1:3000.

### Adicionando conversas

Exporte a conversa no WhatsApp (com mídia) e descompacte o `.zip`. Depois, escolha um dos caminhos:

- **Pelo app:** clique em **Importar conversa**, no rodapé da lista, e selecione a pasta. Ela é enviada para `data/` e aberta em seguida. Se já existir uma pasta com o mesmo nome, a importação é recusada (nada é sobrescrito).
- **Manualmente:** copie a pasta para dentro de `data/`, uma subpasta por conversa, com o `.txt` e as mídias juntos:

```
data/
  WhatsApp Chat with Maria/
    WhatsApp Chat with Maria.txt
    IMG-20250411-WA0136.jpg
    PTT-20250412-WA0013.opus
    ...
```

O servidor mapeia `data/` sozinho e a página atualiza a lista ao voltar para a aba (e a cada poucos segundos enquanto o acervo está vazio): pastas novas aparecem sem reiniciar nada. O título vem do nome da pasta, sem o prefixo `WhatsApp Chat with `.

Por enquanto, o Zapteca lê exportações feitas com o WhatsApp configurado em **inglês**.

### Quem exportou

As mensagens de quem exportou aparecem à direita. O Zapteca descobre essa pessoa sozinho, pelo marcador "You deleted this message" ou por quem participa de mais conversas. Se a detecção errar (por exemplo, com um único grupo), defina `OWNER_NAME` no `.env`.

### Configuração

Todas as variáveis são opcionais. Copie `.env.example` para `.env` para ajustar porta, pasta de dados, quem exportou, tamanho de página e limites da busca. Por padrão o servidor escuta só em `127.0.0.1`, já que os dados são pessoais.

## API

| Método e rota | Descrição |
| --- | --- |
| `GET /api/health` | Status do servidor |
| `GET /api/settings` | Configurações usadas pelo frontend |
| `GET /api/chats` | Resumo das conversas (mais recente primeiro) |
| `GET /api/chats/:id` | Resumo de uma conversa |
| `GET /api/chats/:id/messages?before=&limit=` | Página de mensagens terminando antes do índice `before` (sem ele, as mais recentes) |
| `GET /api/chats/:id/media` | Fotos e vídeos da conversa |
| `GET /api/chats/:id/search?q=` | Ocorrências do termo (ignora maiúsculas e acentos) |
| `GET /api/search?q=&offset=&limit=` | Busca em todas as conversas: mensagens encontradas (mais recentes primeiro), com trecho |
| `POST /api/imports` | Importa uma pasta (multipart: `folderName` + `files[]`) para `data/` |
| `GET /media/:id/:arquivo` | Arquivo de mídia (com suporte a `Range`) |

Respostas de sucesso vêm como `{ "data": ..., "meta"?: ... }` e erros como `{ "error": { "code", "message" } }`, com status HTTP adequado (400, 404, 409, 413, 422, 500).

## Estrutura

```
src/
  server.js            ponto de entrada (porta, encerramento gracioso)
  app.js               app Express: segurança, compressão, rotas, estáticos, erros
  container.js         composição das dependências
  config/              AppConfig (variáveis de ambiente validadas)
  core/                erros de aplicação e logger
  domain/              Chat, Message, Attachment
  parsing/             WhatsAppParser, SystemMessageTranslator
  infrastructure/      leitura de data/ e watcher
  repositories/        ChatRepository (cache em memória)
  services/            ChatService, SearchService, MediaService
  http/                rotas, controllers, presenters, middlewares, validação
shared/                código usado pelo servidor e pelo navegador (constantes, formatação, normalização de texto)
public/                frontend (index.html, css/, js/)
test/                  testes (node:test + supertest) e fixtures
data/                  suas exportações (fora do git)
```

Detalhes de arquitetura e convenções para quem for alterar o código estão no [CLAUDE.md](CLAUDE.md).

## Recursos

- Balões com agrupamento por remetente, horário, ✓✓ e "Editada"; formatação do WhatsApp, links e emojis grandes
- Separadores de data fixos no topo, mensagens de sistema traduzidas, mensagens apagadas e mídia omitida
- Rolagem infinita para cima, com as mensagens paginadas pela API
- Mensagens de voz com velocidade 1×/1,5×/2×, vídeos e figurinhas
- Galeria de fotos e vídeos por mês e visualizador em tela cheia (←/→, Esc)
- Busca global na barra lateral: conversas pelo nome e mensagens de todas as conversas, com trecho destacado; clicar abre a conversa na mensagem
- Busca na conversa com contador "N de M", navegação ↑/↓ e debounce
- Visual Y2K Futurism (cromados, gel aqua, Michroma) com layout mobile e tema escuro automático
