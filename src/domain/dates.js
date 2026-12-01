/**
 * Utilitários de data do domínio. As datas do histórico representam o
 * horário de parede do celular (sem fuso), então trabalhamos sempre com
 * os getters locais.
 */

/** @param {Date} a @param {Date} b */
export function isSameDay(a, b) {
  return Boolean(a && b) && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * "2025-04-11T22:29:00" (sem "Z"): o navegador interpreta como horário
 * local, preservando o horário original independentemente do fuso.
 * @param {Date} date
 */
export function toLocalIsoString(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}
