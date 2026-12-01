import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OwnerDetector } from '../../src/parsing/OwnerDetector.js';

const chat = (title, ...lines) => ({ title, text: lines.join('\n') });
const detector = new OwnerDetector();

describe('OwnerDetector', () => {
  it('em uma conversa individual, o dono é quem não dá nome à conversa', () => {
    assert.equal(detector.detect([chat('Ana', '1/1/26, 10:00 - Ana: oi', '1/1/26, 10:01 - Bia: oi, Ana')]), 'Bia');
  });

  it('escolhe quem aparece em mais conversas', () => {
    const owner = detector.detect([
      chat('Grupo A', '1/1/26, 10:00 - Ana: oi', '1/1/26, 10:01 - Bia: oi', '1/1/26, 10:02 - Caio: oi'),
      chat('Grupo B', '1/1/26, 10:00 - Bia: olá', '1/1/26, 10:01 - Davi: olá'),
    ]);
    assert.equal(owner, 'Bia');
  });

  it('"You deleted this message" é o sinal mais forte', () => {
    const owner = detector.detect([
      chat('Grupo A', '1/1/26, 10:00 - Ana: oi', '1/1/26, 10:01 - Bia: oi'),
      chat('Grupo B', '1/1/26, 10:00 - Bia: oi', '1/1/26, 10:01 - Caio: You deleted this message'),
    ]);
    assert.equal(owner, 'Caio');
  });

  it('retorna null quando não há como decidir', () => {
    assert.equal(detector.detect([chat('Grupo', '1/1/26, 10:00 - Ana: oi', '1/1/26, 10:01 - Bia: oi')]), null);
    assert.equal(detector.detect([chat('Vazia', '')]), null);
    assert.equal(detector.detect([]), null);
  });
});
