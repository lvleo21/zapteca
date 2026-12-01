/**
 * Formatação de datas no padrão usado pelo WhatsApp (pt-BR).
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export class DateFormatter {
  /** @param {string} locale */
  constructor(locale) {
    this.timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
    this.dateFormat = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
    this.weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long' });
    this.longFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    this.monthFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  }

  /** "Dezembro de 2026" */
  monthYear(date) {
    return DateFormatter.capitalize(this.monthFormat.format(date));
  }

  static startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  static isSameDay(a, b) {
    return Boolean(a && b) && DateFormatter.startOfDay(a).getTime() === DateFormatter.startOfDay(b).getTime();
  }

  /** Diferença em dias de calendário entre a data e hoje. */
  static daysAgo(date, now = new Date()) {
    return Math.round((DateFormatter.startOfDay(now) - DateFormatter.startOfDay(date)) / DAY_MS);
  }

  static capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** "14:32" */
  time(date) {
    return this.timeFormat.format(date);
  }

  /** "01/12/2026" */
  date(date) {
    return this.dateFormat.format(date);
  }

  /** "1 de dezembro de 2026" */
  long(date) {
    return this.longFormat.format(date);
  }

  /** Rótulo relativo: Hoje / Ontem / dia da semana / data. */
  relativeDay(date) {
    const days = DateFormatter.daysAgo(date);
    if (days === 0) return 'Hoje';
    if (days === 1) return 'Ontem';
    if (days > 1 && days < 7) return DateFormatter.capitalize(this.weekdayFormat.format(date));
    return this.date(date);
  }

  /** Rótulo da lista de conversas: hora para hoje, senão o dia relativo. */
  listLabel(date) {
    return DateFormatter.daysAgo(date) === 0 ? this.time(date) : this.relativeDay(date);
  }

  /** "01/12/2026 às 14:32" */
  full(date) {
    return `${this.date(date)} às ${this.time(date)}`;
  }
}

