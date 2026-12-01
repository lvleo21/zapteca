/**
 * Traduz para pt-BR as mensagens de sistema que o WhatsApp exporta em inglês.
 */
const RULES = [
  [
    /^Messages and calls are end-to-end encrypted\..*$/s,
    () => '🔒 As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta. Somente as pessoas que fazem parte da conversa podem ler, ouvir ou compartilhar esse conteúdo.',
  ],
  [/^Your security code with (.+) changed\..*$/s, (_, name) => `O seu código de segurança com ${name} mudou.`],
  [/^(.+) changed their phone number to a new number\..*$/s, (_, name) => `${name} mudou para um novo número de telefone.`],
  [/^(.+) changed their phone number\..*$/s, (_, name) => `${name} mudou de número. Você está conversando com o novo número.`],
  [/^You blocked this contact\.?.*$/s, () => 'Você bloqueou este contato.'],
  [/^You unblocked this contact\.?.*$/s, () => 'Você desbloqueou este contato.'],
  [/^Missed voice call$/i, () => '📞 Chamada de voz perdida'],
  [/^Missed video call$/i, () => '📹 Chamada de vídeo perdida'],
];

export class SystemMessageTranslator {
  /** @param {string} text */
  translate(text) {
    for (const [pattern, replace] of RULES) {
      const match = pattern.exec(text);
      if (match) return replace(...match);
    }
    return text;
  }
}
