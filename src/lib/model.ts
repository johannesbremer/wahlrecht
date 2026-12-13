import * as d3 from 'd3';
import { DAY, NAMED_MAP, PARTIES, REGION, SEAT_ORDER, THRESHOLD, keyOf } from './const';
import { POLLS, slugify, type Poll, type Values } from './data';

// ---------------------------------------------------------------- Glättung
export interface Smoothed { grid: number[]; v: Record<string, (number | null)[]> }

// Gleitender Durchschnitt mit adaptiver Bandbreite: σ ist mindestens `sigmaDays`, wird
// aber so weit, dass immer die k nächsten Umfragen (mit Wert für die Partei) eingehen.
// So bleiben die Linien auch bei dünner Umfragelage (Landtage) durchgehend verbunden –
// vom ersten bis zum letzten Wert der Partei.
export function smoothSeries(polls: Poll[], parties: string[], sigmaDays: number, k = 3): Smoothed {
  if (!polls.length) return { grid: [], v: {} };
  const sigMin = sigmaDays * DAY;
  const step = (polls.length > 800 ? 3.5 : 7) * DAY;
  const t0 = polls[0].t, t1 = polls[polls.length - 1].t;
  const grid: number[] = [];
  for (let t = t0; t < t1; t += step) grid.push(t);
  grid.push(t1);
  const v: Smoothed['v'] = {};
  for (const p of parties) {
    const pts = polls.filter(x => x.v[p] != null);
    const out: (number | null)[] = v[p] = new Array(grid.length).fill(null);
    if (!pts.length) continue;
    const ts = pts.map(x => x.t), vs = pts.map(x => x.v[p]);
    const first = ts[0], last = ts[ts.length - 1];
    for (let i = 0; i < grid.length; i++) {
      const t = grid[i];
      // nicht vor der ersten Umfrage der Partei; nach der letzten noch bis 3σ weiterführen,
      // damit selten abgefragte Parteien (z. B. FW im Bund) am aktuellen Rand nicht fehlen
      if (t < first || t > last + 3 * sigMin) continue;
      // Abstand zur k-nächsten Umfrage
      let r = d3.bisectLeft(ts, t), l = r - 1, dk = 0;
      for (let c = 0; c < k && (l >= 0 || r < ts.length); c++) {
        const dl = l >= 0 ? t - ts[l] : Infinity, dr = r < ts.length ? ts[r] - t : Infinity;
        if (dl <= dr) { dk = dl; l--; } else { dk = dr; r++; }
      }
      const sig = Math.max(sigMin, dk), reach = 3 * sig;
      let sw = 0, sv = 0;
      for (let j = d3.bisectLeft(ts, t - reach); j < ts.length && ts[j] <= t + reach; j++) {
        const d = (ts[j] - t) / sig, w = Math.exp(-0.5 * d * d);
        sw += w; sv += w * vs[j];
      }
      if (sw > 1e-9) out[i] = sv / sw;
    }
  }
  return { grid, v };
}
export function valueAt(S: Smoothed, p: string, t: number): number | null {
  const g = S.grid; const arr = S.v[p];
  if (!g.length || !arr) return null;
  const i = d3.bisectLeft(g, t);
  if (i <= 0) return arr[0];
  if (i >= g.length) return arr[g.length - 1];
  const a = arr[i - 1], b = arr[i];
  if (a == null || b == null) return a ?? b;
  return a + (b - a) * (t - g[i - 1]) / (g[i] - g[i - 1]);
}
export function snapshotAt(S: Smoothed, parties: string[], t: number): Values {
  const out: Values = {};
  for (const p of parties) { const x = valueAt(S, p, t); if (x != null) out[p] = x; }
  return out;
}

// ---------------------------------------------------------------- Sitze & Koalitionen
function sainteLague(votes: Values, seats: number) {
  const ps = Object.keys(votes), s: Record<string, number> = Object.fromEntries(ps.map(p => [p, 0]));
  if (!ps.length) return s;
  for (let i = 0; i < seats; i++) {
    let best = ps[0], bq = -1;
    for (const p of ps) { const q = votes[p] / (2 * s[p] + 1); if (q > bq) { bq = q; best = p; } }
    s[best]++;
  }
  return s;
}
export interface Coalition { members: string[]; key: string; seats: number; share: number; majority: boolean; needed: boolean }
export interface Analysis { qual: string[]; seatMap: Record<string, number>; seats: number; half: number; list: Coalition[] }
export function analyze(values: Values, seats: number): Analysis {
  const qual = SEAT_ORDER.filter(p => values[p] != null && values[p] >= THRESHOLD);
  const qv = Object.fromEntries(qual.map(p => [p, values[p]]));
  const seatMap = sainteLague(qv, seats);
  const qualSum = d3.sum(qual, p => values[p]);
  const half = seats / 2;
  const list: Coalition[] = [];
  const n = qual.length;
  for (let mask = 1; mask < (1 << n); mask++) {
    const members = qual.filter((_, i) => mask & (1 << i));
    if (members.length > 4) continue;
    const s = d3.sum(members, p => seatMap[p]);
    const majority = s > half;
    // Nur relevant, wenn jede Partei gebraucht wird: Reicht es auch ohne einen
    // Partner, gibt es bereits eine kleinere Koalition – die größere wird nicht modelliert.
    const needed = majority && members.every(p => s - seatMap[p] <= half);
    members.sort((a, b) => seatMap[b] - seatMap[a]);
    list.push({ members, key: keyOf(members), seats: s, share: d3.sum(members, p => values[p]) / qualSum * 100, majority, needed });
  }
  return { qual, seatMap, seats, half, list };
}
// Reihenfolge für Koalitionslisten: erst wenige Partner, dann mehr Sitze
export const bySize = (a: Coalition, b: Coalition) => a.members.length - b.members.length || b.seats - a.seats;
export const SIZE_LABEL = ['', 'Eine Partei', 'Zwei Parteien', 'Drei Parteien', 'Vier Parteien'];
export const pollMajorities = (p: Poll, seats: number) =>
  analyze(p.v, seats).list.filter(c => c.needed && c.members.length <= 3).sort(bySize);

// ---------------------------------------------------------------- Regionsdaten
export interface RegionData {
  region: string;
  all: Poll[];
  polls: Poll[]; // nach Institutsfilter
  parties: string[];
  S: Smoothed;
  base: Smoothed; // ohne Institutsfilter (für Hauseffekte)
  sigma: number;
  insts: { name: string; slug: string; n: number }[];
  seats: number;
  extent: [number, number];
  byId: Map<string, Poll>;
}
const cache = new Map<string, RegionData>();
export function regionData(region: string, excluded: ReadonlySet<string> = new Set()): RegionData {
  const key = region + '§' + [...excluded].sort().join(',');
  const hit = cache.get(key);
  if (hit) return hit;
  const all = POLLS[region] || [];
  const polls = excluded.size ? all.filter(p => !excluded.has(p.inst)) : all;
  const parties = PARTIES.filter(p => all.some(x => x.v[p] != null));
  const sigma = region === 'bund' ? 14 : 45;
  const S = smoothSeries(polls, parties, sigma);
  const base = excluded.size ? regionData(region).S : S;
  const insts = d3.rollups(all, v => v.length, d => d.inst).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, slug: slugify(name), n }));
  const extent: [number, number] = all.length ? [all[0].t, all[all.length - 1].t] : [Date.now() - 365 * DAY, Date.now()];
  const r: RegionData = { region, all, polls, parties, S, base, sigma, insts, seats: REGION[region].seats, extent, byId: new Map(all.map(p => [p.id, p])) };
  cache.set(key, r);
  return r;
}

// ---------------------------------------------------------------- Koalitionsverlauf
export interface CoalitionSeries {
  members: string[]; key: string; named: boolean;
  share: (number | null)[]; needed: boolean[]; below: (string[] | null)[];
  majW: number; last: number | null;
}
export interface History { out: CoalitionSeries[]; inWin: number[]; byKey: Map<string, CoalitionSeries>; cands: CoalitionSeries[] }
export function coalitionHistory(r: RegionData, win: [number, number]): History {
  const S = r.S, n = S.grid.length;
  const main = r.parties.filter(p => p !== 'Sonstige');
  const qualSum = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (const p of main) { const v = S.v[p][i]; if (v != null && v >= THRESHOLD) qualSum[i] += v; }
  const series = (members: string[]) => {
    const share: (number | null)[] = new Array(n).fill(null), needed: boolean[] = new Array(n).fill(false), below: (string[] | null)[] = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      if (!qualSum[i]) continue;
      // Ohne Daten für einen Partner (vor seiner ersten / nach seiner letzten Umfrage) kein Wert
      if (members.some(p => S.v[p][i] == null)) continue;
      const val = (p: string) => S.v[p][i] as number;
      // Partner unter 5 % sind nicht im Parlament und zählen 0 – die Linie läuft weiter
      const out = members.filter(p => val(p) < THRESHOLD);
      const sh = d3.sum(members, p => (val(p) >= THRESHOLD ? val(p) : 0)) / qualSum[i] * 100;
      share[i] = sh;
      if (out.length) below[i] = out;
      // Mehrheit, bei der jede Partei im Parlament ist und gebraucht wird
      needed[i] = !out.length && sh > 50 && members.every(p => sh - val(p) / qualSum[i] * 100 <= 50);
    }
    return { share, needed, below };
  };
  // Kandidaten: alle 1–3er-Kombinationen der Parteien, die je über 5 % lagen
  const relevant = main.filter(p => S.v[p].some(v => v != null && v >= THRESHOLD));
  const combos: string[][] = [];
  const rec = (start: number, acc: string[]) => {
    if (acc.length) combos.push([...acc]);
    if (acc.length === 3) return;
    for (let i = start; i < relevant.length; i++) rec(i + 1, [...acc, relevant[i]]);
  };
  rec(0, []);
  const [t0, t1] = win;
  const inWin = d3.range(n).filter(i => S.grid[i] >= t0 && S.grid[i] <= t1);
  const out: CoalitionSeries[] = [];
  for (const members of combos) {
    const sr = series(members);
    let majW = 0, last: number | null = null;
    for (const i of inWin) { if (sr.needed[i]) majW++; if (sr.share[i] != null) last = sr.share[i]; }
    out.push({ members: [...members].sort((a, b) => SEAT_ORDER.indexOf(a) - SEAT_ORDER.indexOf(b)), key: keyOf(members), ...sr, majW, last, named: NAMED_MAP.has(keyOf(members)) });
  }
  // Wenige Partner zuerst, benannte Bündnisse vor unbenannten, dann nach Dauer der Mehrheit
  out.sort((a, b) => a.members.length - b.members.length || +b.named - +a.named || b.majW - a.majW);
  // Picker-Kandidaten: Bündnisse mit Mehrheit im Zeitraum
  const cands = out.filter(c => c.members.length >= 2 && c.majW > 0).slice(0, 14);
  return { out, inWin, byKey: new Map(out.map(c => [c.key, c])), cands };
}

// Farbslot je Koalition merken, damit die Farbe der Koalition folgt und nicht dem Rang
const slotMaps: Record<string, Map<string, number>> = {};
export function coalitionSlots(region: string, picks: string[]) {
  const smap = (slotMaps[region] ||= new Map());
  for (const k of [...smap.keys()]) if (!picks.includes(k)) smap.delete(k);
  for (const k of picks) if (!smap.has(k)) { const used = new Set(smap.values()); smap.set(k, [0, 1, 2, 3, 4, 5, 6, 7].find(s => !used.has(s)) ?? 0); }
  return new Map(smap);
}
