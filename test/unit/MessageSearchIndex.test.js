import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MessageSearchIndex } from '../../src/services/MessageSearchIndex.js';
import { createParser } from '../helpers.js';

const TEXT = [
  '1/1/26, 10:00 - A: Qual o *preço* do frete? Frete grátis?',
  '1/1/26, 10:01 - B: IMG-20260101-WA0001.jpg (file attached)',
  'Preço especial',
  '1/1/26, 10:02 - B: <Media omitted>',
  '1/1/26, 10:03 - Your security code with A changed. Tap to learn more.',
  '1/1/26, 10:04 - A: sem relação',
].join('\n');

describe('MessageSearchIndex', () => {
  const chat = createParser().parse({ id: 'c', title: 'C', folderPath: '/tmp', text: TEXT }, { ownerName: 'B' });
  const index = new MessageSearchIndex(chat);

  it('ignora maiúsculas e acentos e conta cada ocorrência', () => {
    assert.deepEqual(index.search('frete'), [
      { messageIndex: 0, messageId: 'c-0', nth: 0 },
      { messageIndex: 0, messageId: 'c-0', nth: 1 },
    ]);
  });

  it('busca no texto visível (sem marcadores) e nas legendas', () => {
    assert.deepEqual(
      index.search('preco').map((o) => o.messageId),
      ['c-0', 'c-1'],
    );
    assert.equal(index.search('*preco*').length, 0);
  });

  it('não indexa mensagens de sistema nem mídia omitida', () => {
    assert.equal(index.search('security').length, 0);
    assert.equal(index.search('codigo').length, 0);
  });
});
