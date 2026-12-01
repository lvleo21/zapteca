import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MediaType, MessageKind } from '#shared/constants.js';
import { createParser } from '../helpers.js';

const TEXT = [
  '4/8/25, 12:26 - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. *Learn more*',
  '4/11/25, 19:56 - Maria: Boa noite!',
  'PROMOÇÃO HOJE AS 20H',
  '4/11/25, 22:29 - Maria: IMG-20250411-WA0136.jpg (file attached)',
  '$20 uma unidade',
  '4/11/25, 22:30 - Maria: STK-20250411-WA0001.webp (file attached)',
  '4/12/25, 08:01 - Dono Teste: PTT-20250412-WA0013.opus (file attached)',
  '4/12/25, 08:57 - Dono Teste: Esse frete dá quantas minis? <This message was edited>',
  '4/17/25, 21:37 - Maria: This message was deleted',
  '4/18/25, 11:58 - Dono Teste: You deleted this message',
  '4/25/25, 16:23 - Dono Teste: <Media omitted>',
  '4/27/25, 09:18 - Maria: ',
  '9/4/25, 09:30 - Your security code with Maria changed. Tap to learn more.',
  '',
].join('\n');

describe('WhatsAppParser', () => {
  const chat = createParser().parse({ id: 'teste', title: 'Teste', folderPath: '/tmp/teste', text: TEXT }, { ownerName: 'Dono Teste' });
  const [notice, multiline, image, sticker, voice, edited, deleted, ownDeleted, omitted, empty, security] = chat.messages;

  it('cria uma mensagem por cabeçalho, com índice e id sequenciais', () => {
    assert.equal(chat.size, 11);
    assert.deepEqual(
      chat.messages.map((m) => [m.index, m.id]),
      chat.messages.map((_, i) => [i, `teste-${i}`]),
    );
  });

  it('lê a data no formato M/D/YY como horário local', () => {
    assert.equal(multiline.date.getFullYear(), 2025);
    assert.equal(multiline.date.getMonth(), 3);
    assert.equal(multiline.date.getDate(), 11);
    assert.equal(multiline.date.getHours(), 19);
    assert.equal(multiline.date.getMinutes(), 56);
  });

  it('junta linhas de continuação ao texto da mensagem', () => {
    assert.equal(multiline.text, 'Boa noite!\nPROMOÇÃO HOJE AS 20H');
    assert.equal(multiline.kind, MessageKind.TEXT);
  });

  it('identifica anexos pelo prefixo do arquivo e usa as linhas seguintes como legenda', () => {
    assert.equal(image.kind, MessageKind.MEDIA);
    assert.equal(image.attachment.type, MediaType.IMAGE);
    assert.equal(image.attachment.fileName, 'IMG-20250411-WA0136.jpg');
    assert.equal(image.text, '$20 uma unidade');
    assert.equal(sticker.attachment.type, MediaType.STICKER);
    assert.equal(voice.attachment.type, MediaType.VOICE);
    assert.equal(voice.text, '');
  });

  it('marca mensagens do dono da exportação como próprias', () => {
    assert.equal(multiline.isOwn, false);
    assert.equal(voice.isOwn, true);
  });

  it('remove o marcador de edição e sinaliza isEdited', () => {
    assert.equal(edited.text, 'Esse frete dá quantas minis?');
    assert.equal(edited.isEdited, true);
  });

  it('reconhece mensagens apagadas, mídia omitida e conteúdo vazio', () => {
    assert.equal(deleted.kind, MessageKind.DELETED);
    assert.equal(deleted.isOwn, false);
    assert.equal(ownDeleted.kind, MessageKind.DELETED);
    assert.equal(ownDeleted.isOwn, true);
    assert.equal(omitted.kind, MessageKind.OMITTED);
    assert.equal(empty.kind, MessageKind.OMITTED);
    assert.equal(empty.sender, 'Maria');
  });

  it('traduz mensagens de sistema', () => {
    assert.equal(notice.kind, MessageKind.SYSTEM);
    assert.equal(notice.sender, null);
    assert.match(notice.text, /^🔒 As mensagens e as chamadas/);
    assert.equal(security.text, 'O seu código de segurança com Maria mudou.');
  });

  it('expõe dados derivados da conversa', () => {
    assert.equal(chat.lastMessage, empty, 'a última mensagem ignora as de sistema');
    assert.deepEqual(chat.mediaCounts, { images: 1, videos: 0 });
    assert.equal(chat.referencesFile('IMG-20250411-WA0136.jpg'), true);
    assert.equal(chat.referencesFile('outro.jpg'), false);
  });

  it('calcula agrupamento visual e mudança de dia', () => {
    assert.equal(multiline.startsDayAfter(notice), true);
    assert.equal(image.startsDayAfter(multiline), false);
    assert.equal(image.continues(multiline), true);
    assert.equal(voice.continues(sticker), false, 'remetente diferente');
    assert.equal(multiline.continues(notice), false, 'mensagem de sistema quebra o grupo');
  });

  it('sem dono conhecido, só "You deleted this message" é marcado como próprio', () => {
    const anonymous = createParser().parse({ id: 'teste', title: 'Teste', folderPath: '/tmp/teste', text: TEXT });
    assert.deepEqual(
      anonymous.messages.filter((m) => m.isOwn).map((m) => m.index),
      [ownDeleted.index],
    );
  });

  it('gera prévias para a lista de conversas', () => {
    assert.equal(image.preview, '📷 $20 uma unidade');
    assert.equal(voice.preview, '🎤 Mensagem de voz');
    assert.equal(ownDeleted.preview, '🚫 Você apagou esta mensagem');
  });
});
