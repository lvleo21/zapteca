import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findAll, fold } from '#shared/text/fold.js';
import { TextFormatter } from '#shared/text/TextFormatter.js';

/** textContent de um HTML simples (sem DOM): remove tags e desfaz escapes. */
function textContent(html) {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

describe('TextFormatter', () => {
  it('escapa HTML', () => {
    assert.equal(TextFormatter.toHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });

  it('aplica a formatação do WhatsApp', () => {
    assert.equal(TextFormatter.toHtml('*Nome:* azul'), '<strong>Nome:</strong> azul');
    assert.equal(TextFormatter.toHtml('_itálico_ e ~riscado~'), '<em>itálico</em> e <del>riscado</del>');
    assert.equal(TextFormatter.toHtml('```código```'), '<code>código</code>');
  });

  it('não formata marcadores soltos', () => {
    assert.equal(TextFormatter.toHtml('2 * 3 * 4'), '2 * 3 * 4');
    assert.equal(TextFormatter.toHtml('snake_case_name'), 'snake_case_name');
  });

  it('transforma URLs em links sem aplicar formatação dentro delas', () => {
    const html = TextFormatter.toHtml('veja https://example.com/a_b_c?x=1 _ok_');
    assert.match(html, /<a href="https:\/\/example\.com\/a_b_c\?x=1" target="_blank" rel="noopener noreferrer">/);
    assert.match(html, /<em>ok<\/em>$/);
  });

  it('toPlainText é igual ao texto visível de toHtml', () => {
    const samples = [
      '*Nome:* Street beasts 11\n*Preço:* R$ 23,00',
      'veja https://example.com/a_b_c?x=1 _ok_ ~no~',
      '```const a = <b>;``` & "aspas"',
      'texto comum, sem nada',
      '2 * 3 * 4 e snake_case',
    ];
    for (const sample of samples) assert.equal(TextFormatter.toPlainText(sample), textContent(TextFormatter.toHtml(sample)), sample);
  });

  it('detecta mensagens só com poucos emojis', () => {
    assert.equal(TextFormatter.isEmojiOnly('🤣🤣'), true);
    assert.equal(TextFormatter.isEmojiOnly('👍🏽'), true);
    assert.equal(TextFormatter.isEmojiOnly('🤣🤣🤣🤣'), false);
    assert.equal(TextFormatter.isEmojiOnly('kkk 😂'), false);
    assert.equal(TextFormatter.isEmojiOnly('10'), false);
  });
});

describe('fold', () => {
  it('remove acentos e maiúsculas', () => {
    assert.equal(fold('Preço AÇÃO Ñandú'), 'preco acao nandu');
  });

  it('encontra ocorrências sem sobreposição', () => {
    assert.deepEqual(findAll('aaaa', 'aa'), [0, 2]);
    assert.deepEqual(findAll('frete e frete', 'frete'), [0, 8]);
    assert.deepEqual(findAll('abc', ''), []);
  });
});
