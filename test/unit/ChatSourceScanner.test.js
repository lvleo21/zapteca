import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ChatSourceScanner } from '../../src/infrastructure/ChatSourceScanner.js';
import { FIXTURES_DATA_DIR } from '../helpers.js';

describe('ChatSourceScanner', () => {
  it('mapeia cada subpasta com .txt e ignora as demais', async () => {
    const sources = await new ChatSourceScanner({ dataDir: FIXTURES_DATA_DIR }).scan();
    assert.deepEqual(
      sources.map(({ id, title }) => ({ id, title })),
      [
        { id: 'ciclano', title: 'Ciclano' },
        { id: 'fulano-de-tal', title: 'Fulano de Tal' },
      ],
    );
    assert.ok(sources[1].textPath.endsWith('WhatsApp Chat with Fulano de Tal.txt'));
  });

  it('retorna lista vazia quando o diretório não existe', async () => {
    const sources = await new ChatSourceScanner({ dataDir: path.join(FIXTURES_DATA_DIR, 'nao-existe') }).scan();
    assert.deepEqual(sources, []);
  });

  describe('com títulos que geram o mesmo id', () => {
    let dir;

    before(async () => {
      dir = await fs.mkdtemp(path.join(os.tmpdir(), 'scanner-'));
      for (const name of ['WhatsApp Chat with João', 'Joao']) {
        await fs.mkdir(path.join(dir, name));
        await fs.writeFile(path.join(dir, name, 'chat.txt'), '1/1/26, 10:00 - A: oi\n');
      }
    });

    after(() => fs.rm(dir, { recursive: true, force: true }));

    it('gera ids únicos e sem acentos', async () => {
      const ids = (await new ChatSourceScanner({ dataDir: dir }).scan()).map((source) => source.id);
      assert.deepEqual(ids, ['joao', 'joao-2']);
    });
  });

  it('slugify normaliza acentos e símbolos', () => {
    assert.equal(ChatSourceScanner.slugify('Loja do João!'), 'loja-do-joao');
    assert.equal(ChatSourceScanner.slugify('Ação & Reação'), 'acao-reacao');
    assert.equal(ChatSourceScanner.slugify('🙂'), 'chat');
  });
});
