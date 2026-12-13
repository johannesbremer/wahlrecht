import * as d3 from 'd3';

const de = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €'] });
const deT = d3.timeFormatLocale({
  dateTime: '%A, der %e. %B %Y, %X', date: '%d.%m.%Y', time: '%H:%M:%S', periods: ['AM', 'PM'],
  days: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  shortDays: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  shortMonths: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
});
const dmy = deT.utcFormat('%d.%m.%Y');
const long = deT.utcFormat('%-d. %B %Y');
export const fmtDate = (t: number) => dmy(new Date(t));
export const fmtDateLong = (t: number) => long(new Date(t));
export const fmtInt = de.format(',d');
const f1 = de.format('.1f');
const fd = de.format('d');
export const fPct = (v: number | null | undefined) => (v == null ? '–' : (Math.abs(v - Math.round(v)) < 0.05 ? fd(Math.round(v)) : f1(v)));
export const fSigned = (v: number) => (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + f1(Math.abs(v));
const fYear = deT.utcFormat('%Y'), fMon = deT.utcFormat('%b'), fDay = deT.utcFormat('%-d. %b');
export const multiTime = (d: Date | d3.NumberValue) => {
  const dt = d as Date;
  return d3.utcYear(dt) < dt ? (d3.utcMonth(dt) < dt ? fDay(dt) : fMon(dt)) : fYear(dt);
};

// ISO-Datum (UTC) <-> Zeitstempel, für die URL
export const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);
export const parseIso = (s: string) => Date.parse(s + 'T00:00:00Z');
