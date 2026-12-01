import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SnippetBuilder } from '../../src/services/SnippetBuilder.js';

describe('SnippetBuilder', () => {
  const builder = new SnippetBuilder({ before: 10, after: 15 });

  it('mantém textos curtos inteiros, em uma linha', () => {
    assert.equal(builder.build('Qual o\nfrete?', 'frete'), 'Qual o frete?');
  });

  it('recorta em volta da ocorrência sem partir palavras', () => {
    const text = 'Primeiro um texto longo de introdução e então o frete grátis para todo o Brasil inteiro';
    assert.equal(builder.build(text, 'frete'), '… e então o frete grátis para …');
  });

  it('encontra a ocorrência ignorando acentos', () => {
    const text = 'Uma frase bem comprida antes de chegar no Preço final da miniatura azul';
    assert.match(builder.build(text, 'preco'), /Preço final/);
  });

  it('não parte emojis ao cortar', () => {
    const text = `${'🏁'.repeat(30)}frete`;
    const snippet = builder.build(text, 'frete');
    assert.ok(snippet.endsWith('frete'));
    assert.ok(snippet.isWellFormed(), 'nenhuma metade de emoji solta');
  });

  it('sem ocorrência, retorna o começo do texto', () => {
    assert.equal(builder.build('texto qualquer sem o termo procurado aqui', 'zzz'), 'texto qualquer …');
  });
});
