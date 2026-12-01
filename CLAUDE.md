# CLAUDE.md

**Zapteca**: acervo de conversas exportadas do WhatsApp. Servidor Express 5 (ES modules, Node ≥ 22.9) que lê `data/` e expõe uma API JSON, mais um frontend em JS puro (ES modules, sem bundler) em `public/`.

## Comandos

Use **yarn** (Yarn 4, `nodeLinker: node-modules`); os scripts estão no `package.json`. O `yarn.lock` vazio na raiz é proposital: há um `package.json` na home do usuário e, sem ele, o Yarn trata este projeto como workspace daquele.

Feche toda mudança com `yarn test` verde.

## Arquitetura

O fluxo de dependências é de mão única. Cada camada importa só as de baixo:

```
http/ (routes → controllers → presenters)  →  services/  →  repositories/  →  infrastructure/ + parsing/  →  domain/
```

- **`domain/`**: entidades imutáveis (`Chat`, `Message`, `Attachment`). Sem Express, sem `fs`, sem URLs.
- **`parsing/`**: `.txt` → `Chat`. Formato de exportação em inglês (`M/D/YY, HH:MM - Remetente: texto`).
- **`infrastructure/`**: disco (`ChatSourceScanner`) e `DirectoryWatcher`.
- **`repositories/ChatRepository`**: cache em memória. Reprocessa um chat quando o mtime do `.txt` muda; reescaneia as pastas após `invalidate()` (o watcher chama).
- **`services/`**: casos de uso. Lançam `NotFoundError`/`ValidationError` de `core/errors.js`.
- **`http/`**: controllers finos (só HTTP ↔ serviço). O `ChatPresenter` é o único lugar que monta DTOs e URLs de mídia. Express 5 propaga erros de handlers `async` para o `errorHandler`, então controllers só lançam erros, sem try/catch.
- **`container.js`**: único lugar que instancia classes; todas as outras recebem dependências pelo construtor. Para uma dependência nova, injete-a aqui.
- **`shared/`**: código isomórfico, importado pelo servidor como `#shared/...` e pelo navegador como `/shared/...`. Use só JavaScript padrão: nada de `node:*` nem de DOM.

Para um endpoint novo: método no serviço → método no controller → rota em `http/routes/index.js` → DTO no presenter → teste em `test/integration/api.test.js`.

## Invariantes

- **Contagem da busca = destaque na tela.** O servidor conta ocorrências em `fold(TextFormatter.toPlainText(texto))` e o navegador destaca em `textContent` de `TextFormatter.toHtml(texto)` com `foldChar`. Qualquer regra nova de formatação vai em `RULES` com as duas saídas (`html` e `plain`); o teste "toPlainText é igual ao texto visível de toHtml" guarda isso.
- **Mídia só sai se for citada.** `/media/:chatId/:fileName` entrega apenas arquivos referenciados por mensagens do chat (`Chat.referencesFile`), via `res.sendFile` com `root`. Preserve essa checagem ao mexer em mídia.
- **Datas são horário de parede.** O parser cria datas locais; a API serializa com `toLocalIsoString` (sem `Z`) e o navegador interpreta como local.
- **Paginação por índice.** Mensagens têm `index` estável; o cliente pede `?before=<index>&limit=`. As dicas `startsDay`/`continuesGroup` vêm prontas do servidor, então o cliente renderiza qualquer página sem a mensagem anterior.
- **O dono das conversas é detectado, nunca fixado no código.** `OwnerResolver` usa `OWNER_NAME` se definido; senão o `OwnerDetector` decide pelos `.txt` ("You deleted this message" > presença em mais conversas). O parser recebe o dono a cada `parse`, e o repositório reprocessa quando ele muda. Exemplos, testes e docs usam nomes genéricos (Maria, João, "Dono Teste").
- **Importação é atômica.** `POST /api/imports` grava os arquivos em `data/.staging/<uuid>/` (ignorada pelo scanner e pelo watcher), valida (um único `.txt`, formato reconhecido pelo parser, nome saneado por `ImportService.sanitizeName`, pasta de destino inexistente) e só então faz `rename` para `data/`. Qualquer falha descarta a pasta temporária, e nada é sobrescrito.
- **Respostas atrasadas são descartadas no cliente.** `ConversationView.session` e `App.currentRouteId` invalidam requisições de uma conversa que já foi trocada; mantenha essa checagem em todo `await` novo nessas classes.

## Convenções

- Identificadores em inglês; comentários, JSDoc, mensagens de erro e textos da interface em pt-BR.
- Classes com injeção pelo construtor, campos privados `#` para estado interno, JSDoc nos construtores e métodos públicos.
- Em regex com faixas Unicode, use property escapes (`/\p{Mn}/gu`, `\p{Emoji_Component}`). Escapes `\uXXXX` já foram convertidos em caracteres invisíveis por ferramentas de edição neste repositório.
- Frontend sem dependências npm: só módulos nativos do navegador e `/shared`.

## Design system

Visual **Y2K Futurism** (https://designmd.app/library/y2k-futurism). `public/css/variables.css` tem duas camadas: tokens `--y2k-*` com os valores do design system, e aliases semânticos (`--surface`, `--gel`, `--chrome`, `--gloss`…) que o resto do CSS consome. Estilos novos usam os aliases; o tema escuro ("Y2K noturno", criado aqui porque o design system não define um) redefine só essa segunda camada.

- **Michroma** (`--font-display`) só na "carcaça": títulos, rótulos em caixa alta, chips, contadores, botões. Texto de mensagens e prévias usa `--font-text`. A fonte vem do pacote `@fontsource/michroma`, servida pelo Express em `/vendor/michroma` (sem requisições externas).
- Texto colorido usa as variantes `-ink` (`--ink`, `--ink-pink`): o primário `#8ab6ff` puro não atinge contraste AA sobre branco.
- Estados vazios, de erro e de "nada encontrado" usam o componente `EmptyState` (ícone em gel, título em Michroma, descrição, ações). Toda tela que pode ficar sem conteúdo precisa de um.
- Linguagem visual: barras cromadas (`--chrome` + `--chrome-shadow`), botões/destaques em gel aqua (`--gel` + `--gloss`), cantos `--radius-md`/`--radius-pill` e transições com `--ease-standard`.

## Dados

`data/` guarda conversas pessoais do usuário (está no `.gitignore`). Testes usam exclusivamente `test/fixtures/data/`; ao precisar de um caso novo, acrescente-o lá. Leia arquivos de `data/` só quando o usuário pedir algo sobre o conteúdo.
