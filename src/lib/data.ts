// Umfragedaten: von update.nu gescrapt, beim Build direkt eingebunden.
import bundRaw from '../../wahlrecht.json';
import laenderRaw from '../../laender.json';
import { BUND_INST, INST_ALIAS, PARTIES } from './const';
import { isoDate } from './format';

export type Values = Record<string, number>;
export interface Poll {
  id: string; // stabil für die URL: Datum + Institut (+ Zähler bei Duplikaten)
  t: number;
  region: string;
  v: Values;
  inst: string;
  client: string | null;
  n: number | null;
  method: string | null;
  start: string | null;
  end: string | null;
}
const META = new Set(['Institut', 'Auftraggeber', 'Befragte', 'Datum', 'Methodik', 'Anzahl', 'Bundesland', 'Beginn', 'Ende']);
type RawRow = Record<string, unknown> & { Datum?: string; Institut?: string; Auftraggeber?: string; Bundesland?: string };

export const scrapedAt: string = __SCRAPED_AT__;
export const dropped = { bund: 0, laender: 0 };

export const slugify = (s: string) =>
  s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

function cleanInst(s: unknown) {
  const c = String(s || '').replace(/-->/g, ' ').replace(/\*+/g, ' ').replace(/(\p{Ll})- (\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();
  return INST_ALIAS[c] || c || 'unbekannt';
}
const cleanText = (s: unknown) => String(s || '').replace(/(\p{Ll})- (\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();

function normalize(r: RawRow, region: string, kind: 'bund' | 'laender'): Poll | null {
  const v: Values = {};
  let sum = 0, main = 0;
  for (const p of PARTIES) {
    const x = r[p];
    if (typeof x === 'number' && isFinite(x) && x >= 0 && x <= 100) {
      v[p] = x; sum += x; if (p !== 'Sonstige') main++;
    }
  }
  // Übrige Parteispalten (z. B. „Pro DM Schill“ in Hamburg) zu den Sonstigen
  for (const [k, x] of Object.entries(r)) {
    if (META.has(k) || PARTIES.includes(k) || typeof x !== 'number' || !(x > 0 && x <= 100)) continue;
    v.Sonstige = (v.Sonstige ?? 0) + x; sum += x;
  }
  // Plausibilitätsprüfung: Zeilen mit verschobenen/fehlenden Spalten ausfiltern
  if (sum < 88 || sum > 105 || main < 3) { dropped[kind]++; return null; }
  const t = Date.parse(r.Datum + 'T00:00:00Z');
  if (!isFinite(t)) { dropped[kind]++; return null; }
  const inst = String(r.Institut ?? '');
  const n = r.Anzahl;
  return {
    id: '', t, region, v,
    inst: kind === 'bund' ? (BUND_INST[inst] || inst) : cleanInst(inst),
    client: kind === 'bund' ? (inst === 'politbarometer' ? 'ZDF' : null) : cleanText(r.Auftraggeber) || null,
    n: typeof n === 'number' && Number.isFinite(n) && n >= 100 ? n : null,
    method: (r.Methodik as string) || null,
    start: (r.Beginn as string) || null, end: (r.Ende as string) || null,
  };
}

export const POLLS: Record<string, Poll[]> = {};
for (const r of bundRaw as RawRow[]) { const p = normalize(r, 'bund', 'bund'); if (p) (POLLS.bund ||= []).push(p); }
for (const r of laenderRaw as RawRow[]) { const p = normalize(r, String(r.Bundesland), 'laender'); if (p) (POLLS[p.region] ||= []).push(p); }
for (const k in POLLS) {
  POLLS[k].sort((a, b) => a.t - b.t);
  const seen = new Map<string, number>();
  for (const p of POLLS[k]) {
    const base = `${isoDate(p.t)}-${slugify(p.inst)}`;
    const c = (seen.get(base) || 0) + 1;
    seen.set(base, c);
    p.id = c === 1 ? base : `${base}-${c}`;
  }
}
