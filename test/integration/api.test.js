import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { createTestApp, FIXTURE_OWNER } from '../helpers.js';

const { app } = createTestApp();

describe('API', () => {
  describe('GET /api/health e /api/settings', () => {
    it('responde ok', async () => {
      const res = await request(app).get('/api/health').expect(200);
      assert.equal(res.body.data.status, 'ok');
    });

    it('expõe apenas as configurações do cliente', async () => {
      const res = await request(app).get('/api/settings').expect(200);
      assert.deepEqual(Object.keys(res.body.data).sort(), ['maxPageSize', 'pageSize', 'search']);
    });
  });

  describe('GET /api/chats', () => {
    it('lista as conversas da mais recente para a mais antiga', async () => {
      const res = await request(app).get('/api/chats').expect(200).expect('Content-Type', /json/);
      assert.deepEqual(
        res.body.data.map((chat) => chat.id),
        ['fulano-de-tal', 'ciclano'],
      );

      const [fulano] = res.body.data;
      assert.equal(fulano.title, 'Fulano de Tal');
      assert.equal(fulano.messageCount, 9);
      assert.equal(fulano.firstDate, '2026-01-10T09:00:00');
      assert.deepEqual(fulano.media, { images: 1, videos: 0 });
      assert.deepEqual(fulano.lastMessage, { preview: 'veja https://example.com/a_b_c?frete=1 _ok_', isOwn: false, date: '2026-01-11T10:03:00' });
    });

    it('retorna o resumo de uma conversa', async () => {
      const res = await request(app).get('/api/chats/ciclano').expect(200);
      assert.equal(res.body.data.messageCount, 2);
    });

    it('responde 404 para conversa inexistente ou id inválido', async () => {
      const res = await request(app).get('/api/chats/nao-existe').expect(404);
      assert.equal(res.body.error.code, 'NOT_FOUND');
      await request(app).get('/api/chats/ID_INVALIDO').expect(404);
    });
  });

  describe('detecção de quem exportou', () => {
    it('sem OWNER_NAME, identifica o dono pelas conversas', async () => {
      const { app: autoApp } = createTestApp({ OWNER_NAME: '' });
      const { body } = await request(autoApp).get('/api/chats/fulano-de-tal/messages').expect(200);
      const own = body.data.filter((m) => m.isOwn).map((m) => m.sender);
      assert.ok(own.length > 0);
      assert.ok(own.every((sender) => sender === FIXTURE_OWNER));
    });
  });

  describe('GET /api/chats/:id/messages', () => {
    it('sem parâmetros retorna as mais recentes', async () => {
      const res = await request(app).get('/api/chats/fulano-de-tal/messages').expect(200);
      assert.deepEqual(res.body.meta, { start: 0, end: 9, total: 9, hasMore: false });
      assert.equal(res.body.data.length, 9);
    });

    it('pagina com before/limit', async () => {
      const res = await request(app).get('/api/chats/fulano-de-tal/messages?before=6&limit=2').expect(200);
      assert.deepEqual(res.body.meta, { start: 4, end: 6, total: 9, hasMore: true });
      assert.deepEqual(
        res.body.data.map((m) => m.index),
        [4, 5],
      );
    });

    it('serializa mensagens com dicas de renderização e URL da mídia', async () => {
      const { body } = await request(app).get('/api/chats/fulano-de-tal/messages').expect(200);
      const [system, greeting, image, edited] = body.data;

      assert.equal(system.kind, 'system');
      assert.equal(greeting.startsDay, false);
      assert.equal(greeting.continuesGroup, false, 'a anterior é de sistema');
      assert.equal(image.continuesGroup, true);
      assert.deepEqual(image.attachment, { type: 'image', fileName: 'IMG-20260110-WA0001.jpg', url: '/media/fulano-de-tal/IMG-20260110-WA0001.jpg' });
      assert.equal(image.text, '*Nome:* Miniatura azul\n*Preço:* R$ 23,00');
      assert.equal(edited.isOwn, true);
      assert.equal(edited.isEdited, true);
      assert.equal(body.data[4].startsDay, false);
      assert.equal(body.data[5].startsDay, true, 'primeira mensagem do dia seguinte');
    });

    it('valida os parâmetros', async () => {
      for (const query of ['limit=0', 'limit=abc', 'limit=999999', 'before=-1', 'before=1.5']) {
        const res = await request(app).get(`/api/chats/fulano-de-tal/messages?${query}`).expect(400);
        assert.equal(res.body.error.code, 'VALIDATION_ERROR', query);
      }
    });
  });

  describe('GET /api/chats/:id/search', () => {
    it('conta ocorrências ignorando acentos, inclusive em legendas', async () => {
      const res = await request(app).get('/api/chats/fulano-de-tal/search').query({ q: 'PRECO' }).expect(200);
      assert.equal(res.body.data.query, 'preco');
      assert.deepEqual(res.body.data.messageIds, ['fulano-de-tal-1', 'fulano-de-tal-2']);
      assert.equal(res.body.meta.total, 2);
    });

    it('retorna a posição de cada ocorrência', async () => {
      const res = await request(app).get('/api/chats/fulano-de-tal/search?q=frete').expect(200);
      assert.deepEqual(res.body.data.occurrences, [
        { messageIndex: 1, messageId: 'fulano-de-tal-1', nth: 0 },
        { messageIndex: 3, messageId: 'fulano-de-tal-3', nth: 0 },
        { messageIndex: 8, messageId: 'fulano-de-tal-8', nth: 0 },
      ]);
    });

    it('rejeita termos ausentes ou curtos demais', async () => {
      await request(app).get('/api/chats/fulano-de-tal/search').expect(400);
      await request(app).get('/api/chats/fulano-de-tal/search?q=a').expect(400);
      await request(app).get('/api/chats/fulano-de-tal/search?q=ab&q=cd').expect(400);
    });
  });

  describe('GET /api/search (busca global)', () => {
    it('busca em todas as conversas, da mensagem mais recente para a mais antiga', async () => {
      const res = await request(app).get('/api/search?q=FRETE').expect(200);
      assert.equal(res.body.data.query, 'frete');
      assert.deepEqual(
        res.body.data.results.map((r) => r.message.id),
        ['fulano-de-tal-8', 'fulano-de-tal-3', 'fulano-de-tal-1', 'ciclano-1'],
      );
      assert.deepEqual(res.body.meta, { total: 4, occurrences: 4, chats: 2, offset: 0, limit: 50, hasMore: false });
    });

    it('descreve cada resultado com conversa, mensagem e trecho', async () => {
      const res = await request(app).get('/api/search?q=preco').expect(200);
      const [caption] = res.body.data.results;
      assert.deepEqual(caption, {
        chat: { id: 'fulano-de-tal', title: 'Fulano de Tal' },
        message: { id: 'fulano-de-tal-2', index: 2, date: '2026-01-10T09:02:00', sender: 'Fulano de Tal', isOwn: false, attachmentType: 'image' },
        occurrences: 1,
        snippet: 'Nome: Miniatura azul Preço: R$ 23,00',
      });
    });

    it('pagina com offset/limit', async () => {
      const first = await request(app).get('/api/search?q=frete&limit=3').expect(200);
      assert.equal(first.body.data.results.length, 3);
      assert.equal(first.body.meta.hasMore, true);

      const rest = await request(app).get('/api/search?q=frete&limit=3&offset=3').expect(200);
      assert.deepEqual(
        rest.body.data.results.map((r) => r.message.id),
        ['ciclano-1'],
      );
      assert.equal(rest.body.meta.hasMore, false);
    });

    it('valida termo e paginação', async () => {
      await request(app).get('/api/search').expect(400);
      await request(app).get('/api/search?q=a').expect(400);
      await request(app).get('/api/search?q=frete&limit=0').expect(400);
      await request(app).get('/api/search?q=frete&limit=201').expect(400);
      await request(app).get('/api/search?q=frete&offset=-1').expect(400);
    });

    it('retorna lista vazia quando nada é encontrado', async () => {
      const res = await request(app).get('/api/search?q=inexistente').expect(200);
      assert.deepEqual(res.body.data.results, []);
      assert.equal(res.body.meta.total, 0);
    });
  });

  describe('GET /api/chats/:id/media', () => {
    it('lista fotos e vídeos', async () => {
      const res = await request(app).get('/api/chats/fulano-de-tal/media').expect(200);
      assert.equal(res.body.data.length, 1);
      assert.deepEqual(res.body.meta, { total: 1, images: 1, videos: 0 });
    });
  });

  describe('GET /media/:chatId/:fileName', () => {
    it('entrega arquivos citados no histórico', async () => {
      const res = await request(app).get('/media/fulano-de-tal/IMG-20260110-WA0001.jpg').expect(200);
      assert.match(res.headers['content-type'], /image\/jpeg/);
      assert.match(res.headers['cache-control'], /max-age=/);
    });

    it('suporta requisições parciais (Range) para áudio e vídeo', async () => {
      const res = await request(app).get('/media/fulano-de-tal/PTT-20260110-WA0002.opus').set('Range', 'bytes=0-3').expect(206);
      assert.equal(res.headers['content-length'], '4');
    });

    it('não entrega arquivos que não são citados nem caminhos fora da pasta', async () => {
      await request(app).get('/media/fulano-de-tal/segredo.jpg').expect(404);
      await request(app).get('/media/fulano-de-tal/WhatsApp%20Chat%20with%20Fulano%20de%20Tal.txt').expect(404);
      await request(app).get('/media/fulano-de-tal/..%2F..%2F..%2Fpackage.json').expect(404);
      await request(app).get('/media/fulano-de-tal/.env').expect(404);
      await request(app).get('/media/nao-existe/IMG-20260110-WA0001.jpg').expect(404);
    });
  });

  describe('frontend e erros', () => {
    it('serve o index.html e o código compartilhado', async () => {
      await request(app).get('/').expect(200).expect('Content-Type', /html/);
      await request(app).get('/shared/text/fold.js').expect(200).expect('Content-Type', /javascript/);
    });

    it('aplica cabeçalhos de segurança', async () => {
      const res = await request(app).get('/').expect(200);
      assert.match(res.headers['content-security-policy'], /default-src 'self'/);
      assert.equal(res.headers['x-powered-by'], undefined);
    });

    it('responde 404 em JSON para rotas desconhecidas', async () => {
      const res = await request(app).get('/api/nada').expect(404);
      assert.equal(res.body.error.code, 'NOT_FOUND');
    });
  });
});
