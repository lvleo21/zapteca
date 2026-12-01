import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { ImportService, STAGING_DIR_NAME } from '../../src/services/ImportService.js';
import { createTestApp } from '../helpers.js';

const CHAT_TEXT = '1/5/26, 10:00 - Nova Pessoa: Oi! Olha a foto\n1/5/26, 10:01 - Nova Pessoa: IMG-20260105-WA0001.jpg (file attached)\n';

describe('POST /api/imports', () => {
  let dataDir;
  let app;

  before(async () => {
    dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'import-'));
    ({ app } = createTestApp({ DATA_DIR: dataDir }));
  });

  after(() => fs.rm(dataDir, { recursive: true, force: true }));

  const upload = (folderName, files) => {
    const req = request(app).post('/api/imports').field('folderName', folderName);
    for (const [name, content] of files) req.attach('files', Buffer.from(content), name);
    return req;
  };

  const stagingIsEmpty = async () => {
    const entries = await fs.readdir(path.join(dataDir, STAGING_DIR_NAME)).catch(() => []);
    return entries.length === 0;
  };

  it('grava a pasta em data/ e devolve a conversa importada', async () => {
    const res = await upload('WhatsApp Chat with Nova Pessoa', [
      ['WhatsApp Chat with Nova Pessoa.txt', CHAT_TEXT],
      ['IMG-20260105-WA0001.jpg', 'fake-jpeg'],
    ]).expect(201);

    assert.equal(res.body.data.id, 'nova-pessoa');
    assert.equal(res.body.data.title, 'Nova Pessoa');
    assert.equal(res.body.data.messageCount, 2);

    const files = await fs.readdir(path.join(dataDir, 'WhatsApp Chat with Nova Pessoa'));
    assert.deepEqual(files.sort(), ['IMG-20260105-WA0001.jpg', 'WhatsApp Chat with Nova Pessoa.txt']);
    assert.ok(await stagingIsEmpty());

    const list = await request(app).get('/api/chats').expect(200);
    assert.ok(list.body.data.some((chat) => chat.id === 'nova-pessoa'));
    await request(app).get('/media/nova-pessoa/IMG-20260105-WA0001.jpg').expect(200);
  });

  it('aceita nomes com acento', async () => {
    const res = await upload('WhatsApp Chat with PRÉ-VENDAS', [['WhatsApp Chat with PRÉ-VENDAS.txt', CHAT_TEXT]]).expect(201);
    assert.equal(res.body.data.title, 'PRÉ-VENDAS');
    await fs.access(path.join(dataDir, 'WhatsApp Chat with PRÉ-VENDAS', 'WhatsApp Chat with PRÉ-VENDAS.txt'));
  });

  it('recusa importar por cima de uma conversa existente', async () => {
    const res = await upload('WhatsApp Chat with Nova Pessoa', [['chat.txt', CHAT_TEXT]]).expect(409);
    assert.equal(res.body.error.code, 'CONFLICT');
    assert.ok(await stagingIsEmpty());
  });

  it('exige exatamente um .txt', async () => {
    const none = await upload('Sem texto', [['foto.jpg', 'x']]).expect(400);
    assert.match(none.body.error.message, /não tem o arquivo \.txt/);

    const two = await upload('Dois textos', [
      ['a.txt', CHAT_TEXT],
      ['b.txt', CHAT_TEXT],
    ]).expect(400);
    assert.match(two.body.error.message, /mais de um arquivo \.txt/);
    assert.ok(await stagingIsEmpty());
  });

  it('recusa .txt fora do formato de exportação', async () => {
    const res = await upload('Lista de compras', [['lista.txt', 'arroz\nfeijão\n']]).expect(422);
    assert.equal(res.body.error.code, 'UNRECOGNIZED_FORMAT');
    await assert.rejects(fs.access(path.join(dataDir, 'Lista de compras')));
  });

  it('grava só o nome do arquivo, sem caminhos, e recusa arquivos ocultos', async () => {
    const res = await upload('Fora da pasta', [
      ['../../fora.txt', CHAT_TEXT],
      ['../IMG-1.jpg', 'x'],
    ]).expect(201);
    const files = await fs.readdir(path.join(dataDir, 'Fora da pasta'));
    assert.deepEqual(files.sort(), ['IMG-1.jpg', 'fora.txt']);
    assert.equal(res.body.data.title, 'Fora da pasta');
    await assert.rejects(fs.access(path.join(dataDir, '..', 'fora.txt')));

    await upload('Com oculto', [
      ['chat.txt', CHAT_TEXT],
      ['.DS_Store', 'x'],
    ]).expect(400);
    assert.ok(await stagingIsEmpty());
  });
});

describe('ImportService.sanitizeName', () => {
  it('remove separadores, caracteres proibidos e pontos iniciais', () => {
    assert.equal(ImportService.sanitizeName('WhatsApp Chat with Ana'), 'WhatsApp Chat with Ana');
    assert.equal(ImportService.sanitizeName('../../etc'), 'etc');
    assert.equal(ImportService.sanitizeName('a/b\\c:d*e?'), 'a b c d e');
    assert.equal(ImportService.sanitizeName('.oculto'), 'oculto');
    assert.equal(ImportService.sanitizeName('..'), '');
    assert.equal(ImportService.sanitizeName('   '), '');
  });
});
