/* Umfragen & Koalitionen – liest window.WAHL (erzeugt von update.nu). */
(() => {
'use strict';

const DAY = 864e5;
const THRESHOLD = 5;

// ---------------------------------------------------------------- Konstanten
const PARTIES = ['CDU/CSU', 'AfD', 'SPD', 'GRÜNE', 'LINKE', 'BSW', 'FDP', 'FW', 'PIRATEN', 'Sonstige'];
const SEAT_ORDER = ['LINKE', 'BSW', 'SPD', 'GRÜNE', 'PIRATEN', 'FDP', 'FW', 'CDU/CSU', 'AfD']; // links → rechts im Plenum
const PARTY_VAR = {
  'CDU/CSU': '--p-union', SPD: '--p-spd', 'GRÜNE': '--p-gruene', FDP: '--p-fdp', LINKE: '--p-linke',
  AfD: '--p-afd', BSW: '--p-bsw', FW: '--p-fw', PIRATEN: '--p-piraten', Sonstige: '--p-sonst',
};
const SHORT = { SPD: 'SPD', 'GRÜNE': 'Grüne', FDP: 'FDP', LINKE: 'Linke', AfD: 'AfD', BSW: 'BSW', FW: 'FW', PIRATEN: 'Piraten', Sonstige: 'Sonstige' };

const REGIONS = [
  { id: 'bund', name: 'Bundestag', seats: 630 },
  { id: 'baden-wuerttemberg', name: 'Baden-Württemberg', seats: 120 },
  { id: 'bayern', name: 'Bayern', seats: 180 },
  { id: 'berlin', name: 'Berlin', seats: 130 },
  { id: 'brandenburg', name: 'Brandenburg', seats: 88 },
  { id: 'bremen', name: 'Bremen', seats: 87 },
  { id: 'hamburg', name: 'Hamburg', seats: 121 },
  { id: 'hessen', name: 'Hessen', seats: 110 },
  { id: 'mecklenburg-vorpommern', name: 'Mecklenburg-Vorpommern', seats: 71 },
  { id: 'niedersachsen', name: 'Niedersachsen', seats: 135 },
  { id: 'nrw', name: 'Nordrhein-Westfalen', seats: 181 },
  { id: 'rheinland-pfalz', name: 'Rheinland-Pfalz', seats: 101 },
  { id: 'saarland', name: 'Saarland', seats: 51 },
  { id: 'sachsen', name: 'Sachsen', seats: 120 },
  { id: 'sachsen-anhalt', name: 'Sachsen-Anhalt', seats: 83 },
  { id: 'schleswig-holstein', name: 'Schleswig-Holstein', seats: 69 },
  { id: 'thueringen', name: 'Thüringen', seats: 88 },
];
const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));

const BUND_INST = {
  allensbach: 'Allensbach', emnid: 'Verian (Emnid)', forsa: 'Forsa', politbarometer: 'Forsch’gr. Wahlen',
  gms: 'GMS', dimap: 'Infratest dimap', insa: 'INSA', yougov: 'YouGov', ipsos: 'Ipsos',
};
const INST_ALIAS = {
  'Forsch’gr. Wahlen': 'Forschungsgruppe Wahlen', 'FGW Telefonfeld': 'Forschungsgruppe Wahlen',
  'Info GmbH': 'INFO GmbH', polis: 'Polis', 'Infratest Politikforschung': 'Infratest', 'TNS Infratest': 'Infratest',
  'NFO Infratest': 'Infratest', 'Infratest Burke': 'Infratest', GESS: 'GESS Phone & Field',
};

const ELECTIONS = {
  bund: [['2013-09-22', 'BTW 13'], ['2017-09-24', 'BTW 17'], ['2021-09-26', 'BTW 21'], ['2025-02-23', 'BTW 25']],
};

const NAMED = [
  [['CDU/CSU', 'SPD'], 'Schwarz-Rot'],
  [['CDU/CSU', 'GRÜNE'], 'Schwarz-Grün'],
  [['CDU/CSU', 'FDP'], 'Schwarz-Gelb'],
  [['CDU/CSU', 'AfD'], 'Schwarz-Blau'],
  [['CDU/CSU', 'FW'], 'Schwarz-Orange'],
  [['CDU/CSU', 'BSW'], 'Schwarz-Lila'],
  [['SPD', 'GRÜNE'], 'Rot-Grün'],
  [['SPD', 'LINKE'], 'Rot-Rot'],
  [['SPD', 'FDP'], 'Sozialliberal'],
  [['SPD', 'BSW'], 'Rot-Lila'],
  [['SPD', 'CDU/CSU', 'GRÜNE'], 'Kenia'],
  [['SPD', 'CDU/CSU', 'FDP'], 'Deutschland'],
  [['CDU/CSU', 'GRÜNE', 'FDP'], 'Jamaika'],
  [['SPD', 'GRÜNE', 'FDP'], 'Ampel'],
  [['SPD', 'GRÜNE', 'LINKE'], 'Rot-Rot-Grün'],
  [['CDU/CSU', 'SPD', 'BSW'], 'Brombeere'],
  [['CDU/CSU', 'FW', 'FDP'], 'Bürgerlich (Union/FW/FDP)'],
];
const keyOf = members => [...members].sort().join('|');
const NAMED_MAP = new Map(NAMED.map(([m, n]) => [keyOf(m), n]));

const RANGES = [
  ['6M', 182], ['1J', 365], ['2J', 730], ['4J', 1461], ['10J', 3652], ['Alle', Infinity],
];

// ---------------------------------------------------------------- Formatierung
const de = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €'] });
const deT = d3.timeFormatLocale({
  dateTime: '%A, der %e. %B %Y, %X', date: '%d.%m.%Y', time: '%H:%M:%S', periods: ['AM', 'PM'],
  days: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  shortDays: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  shortMonths: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
});
const fmtDate = deT.utcFormat('%d.%m.%Y');
const fmtDateLong = deT.utcFormat('%-d. %B %Y');
const fmtInt = de.format(',d');
const f1 = de.format('.1f');
const fPct = v => (v == null ? '–' : (Math.abs(v - Math.round(v)) < 0.05 ? de.format('d')(Math.round(v)) : f1(v)));
const fSigned = v => (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + f1(Math.abs(v));
const multiTime = (() => {
  const fY = deT.utcFormat('%Y'), fM = deT.utcFormat('%b'), fMY = deT.utcFormat('%b %Y');
  return d => (d3.utcYear(d) < d ? (d3.utcMonth(d) < d ? deT.utcFormat('%-d. %b')(d) : fM(d)) : fY(d));
})();

// ---------------------------------------------------------------- DOM-Helfer
const $ = s => document.querySelector(s);
function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) n.style.setProperty(sk, sv);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
let CSS = null;
const css = name => (CSS || (CSS = getComputedStyle(document.documentElement))).getPropertyValue(name).trim();
const pcolor = p => css(PARTY_VAR[p] || '--p-sonst');
const coalColor = slot => css(`--c-${slot + 1}`);

function partyName(p, region = state.region) {
  if (p !== 'CDU/CSU') return SHORT[p] || p;
  return region === 'bund' ? 'CDU/CSU' : region === 'bayern' ? 'CSU' : 'CDU';
}
function coalName(members, region = state.region) {
  const named = NAMED_MAP.get(keyOf(members));
  if (named) return named;
  if (members.length === 1) return `${partyName(members[0], region)} allein`;
  return members.map(p => partyName(p, region)).join(' + ');
}

// ---------------------------------------------------------------- Daten
const RAW = window.WAHL;
if (!RAW) {
  document.body.innerHTML = '<p style="padding:40px;font:16px system-ui">Keine Daten gefunden. Bitte zuerst <code>nu update.nu</code> ausführen.</p>';
  return;
}
const dropped = { bund: 0, laender: 0 };

function cleanInst(s) {
  s = String(s || '').replace(/-->/g, ' ').replace(/\*+/g, ' ').replace(/(\p{Ll})- (\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();
  return INST_ALIAS[s] || s || 'unbekannt';
}
function cleanText(s) {
  return String(s || '').replace(/(\p{Ll})- (\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();
}

function normalize(r, region, kind) {
  const v = {};
  let sum = 0, main = 0;
  for (const p of PARTIES) {
    const x = r[p];
    if (typeof x === 'number' && isFinite(x) && x >= 0 && x <= 100) {
      v[p] = x; sum += x; if (p !== 'Sonstige') main++;
    }
  }
  // Plausibilitätsprüfung: Zeilen mit verschobenen/fehlenden Spalten ausfiltern
  if (sum < 88 || sum > 105 || main < 3) { dropped[kind]++; return null; }
  const t = Date.parse(r.Datum + 'T00:00:00Z');
  if (!isFinite(t)) { dropped[kind]++; return null; }
  return {
    t, region, v,
    inst: kind === 'bund' ? (BUND_INST[r.Institut] || r.Institut) : cleanInst(r.Institut),
    client: kind === 'bund' ? (r.Institut === 'politbarometer' ? 'ZDF' : null) : cleanText(r.Auftraggeber) || null,
    n: Number.isFinite(r.Anzahl) && r.Anzahl >= 100 ? r.Anzahl : null,
    method: r.Methodik || null,
    start: r.Beginn || null, end: r.Ende || null,
  };
}

const POLLS = {};
for (const r of RAW.bund || []) { const p = normalize(r, 'bund', 'bund'); if (p) (POLLS.bund ||= []).push(p); }
for (const r of RAW.laender || []) { const p = normalize(r, r.Bundesland, 'laender'); if (p) (POLLS[r.Bundesland] ||= []).push(p); }
for (const k in POLLS) POLLS[k].sort((a, b) => a.t - b.t);

// ---------------------------------------------------------------- Glättung
// Gleitender Durchschnitt mit adaptiver Bandbreite: σ ist mindestens `sigmaDays`, wird
// aber so weit, dass immer die k nächsten Umfragen (mit Wert für die Partei) eingehen.
// So bleiben die Linien auch bei dünner Umfragelage (Landtage) durchgehend verbunden –
// vom ersten bis zum letzten Wert der Partei.
function smoothSeries(polls, parties, sigmaDays, k = 3) {
  if (!polls.length) return { grid: [], v: {} };
  const sigMin = sigmaDays * DAY;
  const step = (polls.length > 800 ? 3.5 : 7) * DAY;
  const t0 = polls[0].t, t1 = polls[polls.length - 1].t;
  const grid = [];
  for (let t = t0; t < t1; t += step) grid.push(t);
  grid.push(t1);
  const v = {};
  for (const p of parties) {
    const pts = polls.filter(x => x.v[p] != null);
    const out = v[p] = new Array(grid.length).fill(null);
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
function valueAt(S, p, t) {
  const g = S.grid; if (!g.length || !S.v[p]) return null;
  const i = d3.bisectLeft(g, t);
  if (i <= 0) return S.v[p][0];
  if (i >= g.length) return S.v[p][g.length - 1];
  const a = S.v[p][i - 1], b = S.v[p][i];
  if (a == null || b == null) return a ?? b;
  return a + (b - a) * (t - g[i - 1]) / (g[i] - g[i - 1]);
}
function snapshotAt(S, parties, t) {
  const out = {};
  for (const p of parties) { const x = valueAt(S, p, t); if (x != null) out[p] = x; }
  return out;
}

// ---------------------------------------------------------------- Sitze & Koalitionen
function sainteLague(votes, seats) {
  const ps = Object.keys(votes), s = Object.fromEntries(ps.map(p => [p, 0]));
  if (!ps.length) return s;
  for (let i = 0; i < seats; i++) {
    let best = ps[0], bq = -1;
    for (const p of ps) { const q = votes[p] / (2 * s[p] + 1); if (q > bq) { bq = q; best = p; } }
    s[best]++;
  }
  return s;
}
function analyze(values, seats) {
  const qual = SEAT_ORDER.filter(p => values[p] != null && values[p] >= THRESHOLD);
  const qv = Object.fromEntries(qual.map(p => [p, values[p]]));
  const seatMap = sainteLague(qv, seats);
  const qualSum = d3.sum(qual, p => values[p]);
  const half = seats / 2;
  const list = [];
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
// Reihenfolge für Koalitionslisten: erst wenige Partner, dann benannte, dann mehr Sitze
const bySize = (a, b) => a.members.length - b.members.length || b.seats - a.seats;
const SIZE_LABEL = ['', 'Eine Partei', 'Zwei Parteien', 'Drei Parteien', 'Vier Parteien'];

// ---------------------------------------------------------------- Zustand
const state = {
  region: 'bund',
  range: '4J',
  win: null,
  excluded: new Set(),
  hidden: null, // null = Standard: Sonstige und Parteien unter 5 % ausgeblendet
  source: { kind: 'avg', t: null },
  pinned: null,
  picks: {},
  tableLimit: 40,
};
try {
  const h = decodeURIComponent(location.hash.slice(1));
  if (REGION[h]) state.region = h;
  const th = localStorage.getItem('wahl-theme');
  if (th) document.documentElement.dataset.theme = th;
} catch (_) { /* Speicher nicht verfügbar */ }

const cache = new Map();
function R() {
  const key = state.region + '§' + [...state.excluded].sort().join(',');
  if (cache.has(key)) return cache.get(key);
  const all = POLLS[state.region] || [];
  const polls = state.excluded.size ? all.filter(p => !state.excluded.has(p.inst)) : all;
  const parties = PARTIES.filter(p => all.some(x => x.v[p] != null));
  const isBund = state.region === 'bund';
  const sigma = isBund ? 14 : 45;
  const S = smoothSeries(polls, parties, sigma);
  const base = state.excluded.size ? R.base(all, parties, sigma) : S;
  const insts = d3.rollups(all, v => v.length, d => d.inst).sort((a, b) => b[1] - a[1]);
  const r = { all, polls, parties, S, base, sigma, insts, seats: REGION[state.region].seats };
  cache.set(key, r);
  return r;
}
R.base = (all, parties, sigma) => {
  const k = state.region + '§';
  if (cache.has(k)) return cache.get(k).S;
  return smoothSeries(all, parties, sigma);
};

function dataExtent() {
  const r = R();
  const a = r.all;
  return a.length ? [a[0].t, a[a.length - 1].t] : [Date.now() - 365 * DAY, Date.now()];
}
function applyRange() {
  const [lo, hi] = dataExtent();
  const days = RANGES.find(x => x[0] === state.range)?.[1] ?? Infinity;
  state.win = [Math.max(lo, hi - days * DAY), hi];
}

// Im Trenddiagramm ausgeblendete Parteien. Solange niemand eine Kachel angeklickt hat,
// gilt der Standard: Sonstige und alle Parteien, deren Durchschnitt am Ende des
// Zeitraums unter 5 % liegt (oder dort keinen Wert hat).
function hiddenSet() {
  if (state.hidden) return state.hidden;
  const r = R();
  return new Set(r.parties.filter(p => p === 'Sonstige' || !(valueAt(r.S, p, state.win[1]) >= THRESHOLD)));
}

function currentValues() {
  const r = R();
  const s = state.source;
  if (s.kind === 'poll') return { values: { ...s.poll.v }, label: pollLabel(s.poll), poll: s.poll };
  if (s.kind === 'custom') return { values: { ...s.values }, label: 'Eigenes Szenario (frei bearbeitet)' };
  const t = s.t ?? state.win[1];
  const vals = snapshotAt(r.S, r.parties, t);
  return { values: vals, label: `Gleitender Durchschnitt am ${fmtDateLong(new Date(t))}`, t };
}
function pollLabel(p) {
  const bits = [p.inst];
  if (p.client) bits.push(p.client);
  bits.push(`veröffentlicht ${fmtDate(new Date(p.t))}`);
  if (p.n) bits.push(`${fmtInt(p.n)} Befragte`);
  return 'Einzelumfrage: ' + bits.join(' · ');
}

// ---------------------------------------------------------------- Tooltip
const tip = $('#tip');
function showTip(evt, head, meta, rows) {
  tip.replaceChildren();
  tip.append(el('div', { class: 't-head', text: head }));
  if (meta) tip.append(el('div', { class: 't-meta', text: meta }));
  for (const r of rows) {
    tip.append(el('div', { class: 't-row' },
      el('i', { style: { '--c': r.color || 'transparent' } }),
      el('b', { text: r.value }),
      el('span', { text: r.label })));
  }
  tip.hidden = false;
  const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = evt.clientX + pad, y = evt.clientY + pad;
  if (x + w > innerWidth - 8) x = evt.clientX - w - pad;
  if (y + h > innerHeight - 8) y = evt.clientY - h - pad;
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = Math.max(8, y) + 'px';
}
const hideTip = () => { tip.hidden = true; };

// ---------------------------------------------------------------- Steuerung
function renderControls() {
  const sel = $('#region');
  if (!sel.options.length) {
    sel.append(el('option', { value: 'bund', text: 'Bundestag' }));
    const og = el('optgroup', { label: 'Landtage' });
    for (const r of REGIONS.slice(1)) og.append(el('option', { value: r.id, text: r.name }));
    sel.append(og);
    sel.addEventListener('change', () => setRegion(sel.value));
  }
  sel.value = state.region;

  const rg = $('#ranges');
  rg.replaceChildren(...RANGES.map(([k]) => el('button', {
    type: 'button', 'aria-pressed': String(state.range === k), text: k,
    onclick: () => { state.range = k; applyRange(); state.source = { kind: 'avg', t: null }; renderAll(); },
  })));
  if (state.range === 'custom') rg.append(el('button', { type: 'button', class: 'custom', 'aria-pressed': 'true', text: 'Auswahl' }));

  const r = R();
  const list = $('#inst-list');
  list.replaceChildren(
    el('div', { class: 'row-actions' },
      el('button', { class: 'btn tiny', type: 'button', text: 'Alle', onclick: () => { state.excluded.clear(); onFilter(); } }),
      el('button', { class: 'btn tiny', type: 'button', text: 'Keine', onclick: () => { r.insts.forEach(([i]) => state.excluded.add(i)); state.excluded.delete(r.insts[0]?.[0]); onFilter(); } })),
    ...r.insts.map(([name, n]) => {
      const cb = el('input', { type: 'checkbox' });
      cb.checked = !state.excluded.has(name);
      cb.addEventListener('change', () => { cb.checked ? state.excluded.delete(name) : state.excluded.add(name); onFilter(); });
      return el('label', null, cb, el('span', { text: name }), el('span', { class: 'n', text: fmtInt(n) }));
    }));
  const active = r.insts.length - r.insts.filter(([i]) => state.excluded.has(i)).length;
  $('#inst-summary').textContent = state.excluded.size ? `${active} von ${r.insts.length} Instituten` : `Alle ${r.insts.length} Institute`;

  const last = r.all.length ? fmtDateLong(new Date(r.all[r.all.length - 1].t)) : '–';
  $('#stand').textContent = `${REGION[state.region].name} · ${fmtInt(r.all.length)} Umfragen · neueste vom ${last}`;
}
function onFilter() {
  if (state.excluded.size >= R().insts.length) state.excluded.clear();
  state.source = state.source.kind === 'custom' ? state.source : { kind: 'avg', t: null };
  renderAll({ keepFilterOpen: true });
}
function setRegion(id) {
  state.region = id;
  state.excluded.clear();
  state.hidden = null;
  state.source = { kind: 'avg', t: null };
  state.pinned = null;
  state.tableLimit = 40;
  if (state.range === 'custom') state.range = '4J';
  try { history.replaceState(null, '', '#' + id); } catch (_) { /* file:// */ }
  applyRange();
  renderAll();
}

// ---------------------------------------------------------------- Kacheln
function renderTiles() {
  const r = R();
  const t = state.win[1];
  const shown = r.parties.filter(p => valueAt(r.S, p, t) != null);
  shown.sort((a, b) => (a === 'Sonstige') - (b === 'Sonstige') || valueAt(r.S, b, t) - valueAt(r.S, a, t));
  const box = $('#tiles');
  const hidden = hiddenSet();
  box.replaceChildren();
  for (const p of shown) {
    const v = valueAt(r.S, p, t);
    const v30 = valueAt(r.S, p, t - 30 * DAY), v365 = valueAt(r.S, p, t - 365 * DAY);
    const spark = d3.create('svg').attr('viewBox', '0 0 120 26').attr('preserveAspectRatio', 'none');
    const pts = r.S.grid.map((g, i) => [g, r.S.v[p][i]]).filter(d => d[0] >= t - 365 * DAY && d[0] <= t && d[1] != null);
    if (pts.length > 1) {
      const xs = d3.scaleLinear([t - 365 * DAY, t], [0, 120]);
      const ys = d3.scaleLinear(d3.extent(pts, d => d[1]), [24, 2]);
      if (ys.domain()[0] === ys.domain()[1]) ys.domain([ys.domain()[0] - 1, ys.domain()[1] + 1]);
      spark.append('path').attr('d', d3.line(d => xs(d[0]), d => ys(d[1]))(pts))
        .attr('fill', 'none').attr('stroke', pcolor(p)).attr('stroke-width', 1.75).attr('vector-effect', 'non-scaling-stroke');
    }
    const tile = el('button', {
      class: 'tile' + (hidden.has(p) ? ' off' : ''), type: 'button', style: { '--c': pcolor(p) },
      'aria-pressed': String(!hidden.has(p)),
      title: hidden.has(p) ? 'Im Diagramm einblenden' : 'Im Diagramm ausblenden',
      onclick: () => {
        const h = new Set(hiddenSet());
        h.has(p) ? h.delete(p) : h.add(p);
        state.hidden = h;
        renderTiles(); renderTrend(); renderOverview();
      },
    },
      el('div', { class: 'name' }, el('span', { text: partyName(p) })),
      el('div', { class: 'val' }, fPct(v), el('small', { text: '%' })),
      el('div', { class: 'delta' },
        v30 != null ? el('span', { title: 'Veränderung ggü. 30 Tagen vorher (Prozentpunkte)', text: `30 T ${fSigned(v - v30)}` }) : null,
        v365 != null ? el('span', { title: 'Veränderung ggü. 1 Jahr vorher (Prozentpunkte)', text: `1 J ${fSigned(v - v365)}` }) : null),
      spark.node());
    box.append(tile);
  }
}

// ---------------------------------------------------------------- Trenddiagramm
function setupCanvas(container, W, H) {
  const dpr = window.devicePixelRatio || 1;
  const c = el('canvas');
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  c.style.width = W + 'px'; c.style.height = H + 'px';
  c.style.position = 'absolute'; c.style.left = '0'; c.style.top = '0';
  container.append(c);
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  return ctx;
}
// Textbreite messen, damit Ränder zu den Beschriftungen passen statt fester Pixelwerte
const measureCtx = document.createElement('canvas').getContext('2d');
function textW(str, weight = 600, size = 12) {
  measureCtx.font = `${weight} ${size}px Inter, ui-sans-serif, system-ui, sans-serif`;
  return measureCtx.measureText(str).width;
}
function truncate(str, maxW, weight, size) {
  if (textW(str, weight, size) <= maxW) return str;
  let s = str;
  while (s.length > 1 && textW(s + '…', weight, size) > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
// Breite für "Name 00,0" am rechten Rand einer Linie
const endLabelW = names => d3.max(names, n => textW(n + ' ', 600) + textW('00,0', 500)) || 0;
let trendMargin = { l: 30, r: 104 }; // geteilt mit der Übersicht darunter, damit beide fluchten

// Linie zeichnen: durchgehend vom ersten bis zum letzten Wert
function drawSeries(g, idx, val, xf, y, color) {
  const line = d3.line().defined(i => val(i) != null).x(xf).y(i => y(val(i))).curve(d3.curveMonotoneX);
  g.append('path').attr('d', line(idx)).attr('stroke', color).attr('stroke-width', 2.25);
}

function relaxLabels(items, minGap, lo, hi) {
  items.sort((a, b) => a.y - b.y);
  for (let it = 0; it < 30; it++) {
    let moved = false;
    for (let i = 1; i < items.length; i++) {
      const d = items[i].y - items[i - 1].y;
      if (d < minGap) { const s = (minGap - d) / 2; items[i].y += s; items[i - 1].y -= s; moved = true; }
    }
    for (const x of items) x.y = Math.max(lo, Math.min(hi, x.y));
    if (!moved) break;
  }
  return items;
}

function renderTrend() {
  const box = $('#trend');
  box.replaceChildren();
  const r = R();
  const W = box.clientWidth || 800, narrow = W < 640;
  const H = narrow ? 320 : 440;
  const [t0, t1] = state.win;
  const hidden = hiddenSet();
  const parties = r.parties.filter(p => !hidden.has(p));
  const m = { t: 22, r: Math.ceil(Math.min(W * 0.32, Math.max(48, endLabelW(parties.map(p => partyName(p))) + 16))), b: 26, l: 30 };
  trendMargin = { l: m.l, r: m.r };
  const polls = r.polls.filter(p => p.t >= t0 && p.t <= t1);

  $('#trend-sub').textContent = `Punkte: ${fmtInt(polls.length)} einzelne Umfragen · Linien: gleitender Durchschnitt (Gauß-Kernel, σ ≥ ${r.sigma} Tage, bei wenigen Umfragen breiter)`;

  let ymax = 10;
  for (const p of polls) for (const k of parties) if (p.v[k] != null) ymax = Math.max(ymax, p.v[k]);
  const x = d3.scaleUtc([t0, t1], [m.l, W - m.r]);
  const y = d3.scaleLinear([0, Math.ceil((ymax + 1) / 5) * 5], [H - m.b, m.t]);

  // Punkte auf Canvas (performant bei >20.000 Markierungen)
  const ctx = setupCanvas(box, W, H);
  const dotR = polls.length > 600 ? 1.9 : polls.length > 150 ? 2.6 : 3.4;
  ctx.globalAlpha = polls.length > 600 ? 0.32 : 0.5;
  const pts = [];
  for (const p of parties) {
    ctx.fillStyle = pcolor(p);
    ctx.beginPath();
    for (const pl of polls) {
      const v = pl.v[p]; if (v == null) continue;
      const px = x(pl.t), py = y(v);
      ctx.moveTo(px + dotR, py); ctx.arc(px, py, dotR, 0, 2 * Math.PI);
      pts.push([px, py, pl, p]);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).style('position', 'relative');
  const yTicks = y.ticks(Math.min(8, Math.round(H / 55)));
  svg.append('g').selectAll('line').data(yTicks).join('line').attr('class', 'gridline')
    .attr('x1', m.l).attr('x2', W - m.r).attr('y1', d => y(d)).attr('y2', d => y(d));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).tickValues(yTicks).tickSize(0).tickFormat(d => d + (d === yTicks[yTicks.length - 1] ? ' %' : '')))
    .call(g => g.select('.domain').remove()).selectAll('text').attr('dx', -4);
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSizeOuter(0).tickFormat(multiTime));

  // Wahltermine
  const el_ = (ELECTIONS[state.region] || []).map(([d, l]) => [Date.parse(d + 'T00:00:00Z'), l]).filter(d => d[0] >= t0 && d[0] <= t1);
  const eg = svg.append('g').attr('class', 'elect').selectAll('g').data(el_).join('g').attr('transform', d => `translate(${x(d[0])},0)`);
  eg.append('line').attr('y1', m.t - 6).attr('y2', H - m.b);
  eg.append('text').attr('y', m.t - 10).attr('text-anchor', 'middle').text(d => d[1]);

  // Linien
  const S = r.S;
  const idx = S.grid.map((g, i) => i).filter(i => S.grid[i] >= t0 - 14 * DAY && S.grid[i] <= t1);
  const lineG = svg.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
  const labels = [];
  for (const p of parties) {
    drawSeries(lineG, idx, i => S.v[p][i], i => x(Math.max(t0, S.grid[i])), y, pcolor(p));
    const lastI = [...idx].reverse().find(i => S.v[p][i] != null);
    if (lastI != null && S.grid[lastI] >= t0 + (t1 - t0) * 0.9) labels.push({ p, y: y(S.v[p][lastI]), y0: y(S.v[p][lastI]), v: S.v[p][lastI], x: x(S.grid[lastI]) });
  }
  relaxLabels(labels, 15, m.t, H - m.b);
  const lg = svg.append('g');
  for (const L of labels) {
    lg.append('path').attr('d', `M${L.x + 3},${L.y0} L${W - m.r + 6},${L.y}`).attr('stroke', pcolor(L.p)).attr('stroke-width', 1).attr('fill', 'none').attr('opacity', .6);
    const t = lg.append('text').attr('class', 'end-label').attr('x', W - m.r + 10).attr('y', L.y).attr('dy', '0.35em');
    t.append('tspan').text(partyName(L.p) + ' ');
    t.append('tspan').attr('class', 'v').text(fPct(L.v));
  }

  // Auswahlmarkierung
  const s = state.source;
  const selT = s.kind === 'poll' ? s.poll.t : s.kind === 'avg' && s.t != null ? s.t : null;
  if (selT != null && selT >= t0 && selT <= t1) {
    const sg = svg.append('g');
    sg.append('line').attr('class', 'sel-line').attr('x1', x(selT)).attr('x2', x(selT)).attr('y1', m.t).attr('y2', H - m.b);
    sg.append('text').attr('class', 'sel-label').attr('x', x(selT) + (x(selT) > W - m.r - 60 ? -4 : 4)).attr('y', m.t + 10)
      .attr('text-anchor', x(selT) > W - m.r - 60 ? 'end' : 'start').text(s.kind === 'poll' ? s.poll.inst : 'Ø');
    if (s.kind === 'poll') {
      for (const p of parties) if (s.poll.v[p] != null) {
        sg.append('circle').attr('cx', x(selT)).attr('cy', y(s.poll.v[p])).attr('r', 4.5)
          .attr('fill', pcolor(p)).attr('stroke', css('--surface')).attr('stroke-width', 2);
      }
    }
  }

  // Interaktion
  const delaunay = pts.length ? d3.Delaunay.from(pts, d => d[0], d => d[1]) : null;
  const cross = svg.append('line').attr('class', 'crosshair').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
  const hot = svg.append('circle').attr('r', 5.5).attr('fill', 'none').attr('stroke-width', 2).style('display', 'none').style('pointer-events', 'none');
  const nearest = (mx, my) => {
    if (!delaunay) return null;
    const i = delaunay.find(mx, my);
    const d = pts[i];
    return d && Math.hypot(d[0] - mx, d[1] - my) <= 10 ? d : null;
  };
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
    .attr('fill', 'transparent').style('cursor', 'crosshair')
    .on('pointermove', evt => {
      const [mx, my] = d3.pointer(evt);
      const hit = nearest(mx, my);
      if (hit) {
        cross.style('display', 'none');
        hot.style('display', null).attr('cx', hit[0]).attr('cy', hit[1]).attr('stroke', pcolor(hit[3]));
        const pl = hit[2];
        const meta = [fmtDate(new Date(pl.t)), pl.client, pl.n ? fmtInt(pl.n) + ' Befr.' : null].filter(Boolean).join(' · ');
        showTip(evt, pl.inst, meta, r.parties.filter(p => pl.v[p] != null).sort((a, b) => pl.v[b] - pl.v[a])
          .map(p => ({ color: pcolor(p), value: fPct(pl.v[p]) + ' %', label: partyName(p) })));
      } else {
        hot.style('display', 'none');
        const t = x.invert(mx).getTime();
        cross.style('display', null).attr('x1', mx).attr('x2', mx);
        const snap = snapshotAt(S, parties, t);
        const rows = Object.entries(snap).sort((a, b) => b[1] - a[1]).map(([p, v]) => ({ color: pcolor(p), value: fPct(v) + ' %', label: partyName(p) }));
        showTip(evt, 'Ø ' + fmtDateLong(new Date(t)), 'Gleitender Durchschnitt · Klick zum Analysieren', rows);
      }
    })
    .on('pointerleave', () => { cross.style('display', 'none'); hot.style('display', 'none'); hideTip(); })
    .on('click', evt => {
      const [mx, my] = d3.pointer(evt);
      const hit = nearest(mx, my);
      state.source = hit ? { kind: 'poll', poll: hit[2] } : { kind: 'avg', t: x.invert(mx).getTime() };
      state.pinned = null;
      renderTrend(); renderCoalitions(); renderTable();
    });
}

// ---------------------------------------------------------------- Übersicht mit Brush
let brushing = false;
function renderOverview() {
  const box = $('#overview');
  box.replaceChildren();
  const r = R();
  const W = box.clientWidth || 800, H = 58;
  const m = { t: 4, r: trendMargin.r, b: 18, l: trendMargin.l };
  const [lo, hi] = dataExtent();
  const x = d3.scaleUtc([lo, hi], [m.l, W - m.r]);
  let ymax = 10; for (const p of r.parties) for (const v of r.S.v[p] || []) if (v != null) ymax = Math.max(ymax, v);
  const y = d3.scaleLinear([0, ymax], [H - m.b, m.t]);
  const svg = d3.select(box).append('svg').attr('width', W).attr('height', H);
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('rx', 6).attr('fill', css('--surface-2'));
  const g = svg.append('g').attr('fill', 'none').attr('opacity', .85);
  for (const p of r.parties.filter(p => p !== 'Sonstige')) {
    const line = d3.line().defined(i => r.S.v[p][i] != null).x(i => x(r.S.grid[i])).y(i => y(r.S.v[p][i]));
    g.append('path').attr('d', line(d3.range(r.S.grid.length))).attr('stroke', pcolor(p)).attr('stroke-width', 1.1);
  }
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(W < 640 ? 4 : 10).tickSize(0).tickPadding(6).tickFormat(multiTime)).call(g => g.select('.domain').remove());
  const brush = d3.brushX().extent([[m.l, m.t], [W - m.r, H - m.b]])
    .on('end', evt => {
      if (brushing || !evt.sourceEvent) return;
      if (!evt.selection) { state.range = 'Alle'; applyRange(); }
      else {
        const [a, b] = evt.selection.map(v => x.invert(v).getTime());
        if (b - a < 14 * DAY) return;
        state.win = [a, b]; state.range = 'custom';
      }
      state.source = state.source.kind === 'avg' ? { kind: 'avg', t: null } : state.source;
      renderAll({ skipOverview: true });
    });
  const bg = svg.append('g').attr('class', 'brush').call(brush);
  brushing = true;
  bg.call(brush.move, [x(state.win[0]), x(state.win[1])]);
  brushing = false;
}

// ---------------------------------------------------------------- Koalitionen
function hemicycle(seatMap, W) {
  const order = SEAT_ORDER.filter(p => seatMap[p] > 0);
  const n = d3.sum(order, p => seatMap[p]);
  const rows = Math.max(3, Math.min(14, Math.round(Math.sqrt(n / 3.6))));
  const r0 = 0.44;
  const radii = d3.range(rows).map(i => r0 + (1 - r0) * i / (rows - 1));
  const tot = d3.sum(radii);
  const counts = radii.map(rr => Math.floor(n * rr / tot));
  let rest = n - d3.sum(counts);
  for (let i = rows - 1; rest > 0; i = (i - 1 + rows) % rows) { counts[i]++; rest--; }
  const pos = [];
  radii.forEach((rr, i) => {
    const c = counts[i];
    for (let k = 0; k < c; k++) pos.push({ a: Math.PI * (c === 1 ? 0.5 : 1 - k / (c - 1)), r: rr });
  });
  pos.sort((a, b) => b.a - a.a || a.r - b.r);
  let k = 0;
  for (const p of order) for (let s = 0; s < seatMap[p]; s++) pos[k++].p = p;
  const Rr = W / 2 - 6;
  const dot = Math.min(9, (Rr * (1 - r0) / (rows - 1 || 1)) * 0.42);
  return { pos, Rr, dot, n };
}

function renderCoalitions() {
  const r = R();
  const { values, label, poll } = currentValues();
  const res = analyze(values, r.seats);
  $('#coal-source').textContent = `${label} · ${r.seats} Sitze (Regelgröße), Sitzzuteilung nach Sainte-Laguë, 5-%-Hürde`;
  $('#coal-reset').hidden = state.source.kind === 'avg' && state.source.t == null;

  // --- Halbkreis
  const hb = $('#hemi');
  hb.replaceChildren();
  const W = Math.min(520, hb.clientWidth || 480), H = W / 2 + 14;
  const hc = hemicycle(res.seatMap, W);
  const svg = d3.select(hb).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', 'Sitzverteilung: ' + res.qual.map(p => `${partyName(p)} ${res.seatMap[p]}`).join(', '));
  const cx = W / 2, cy = W / 2 + 2;
  const pinnedSet = state.pinned ? new Set(state.pinned.split('|')) : null;
  svg.append('g').selectAll('circle').data(hc.pos.filter(d => d.p)).join('circle')
    .attr('cx', d => cx + Math.cos(d.a) * d.r * hc.Rr).attr('cy', d => cy - Math.sin(d.a) * d.r * hc.Rr)
    .attr('r', hc.dot).attr('fill', d => pcolor(d.p))
    .attr('opacity', d => (pinnedSet && !pinnedSet.has(d.p) ? 0.15 : 1))
    .attr('class', 'seat');
  svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', cy - hc.Rr - 6).attr('y2', cy - hc.Rr * 0.3)
    .attr('stroke', css('--majority-line')).attr('stroke-width', 1).attr('stroke-dasharray', '2 3').attr('opacity', .5);
  const pinnedC = state.pinned && res.list.find(c => c.key === state.pinned);
  svg.append('text').attr('class', 'center-num').attr('x', cx).attr('y', cy - 24).attr('text-anchor', 'middle')
    .text(pinnedC ? pinnedC.seats : res.qual.length ? hc.n : '–');
  svg.append('text').attr('class', 'center-sub').attr('x', cx).attr('y', cy - 6).attr('text-anchor', 'middle')
    .text(pinnedC ? coalName(pinnedC.members) : `Mehrheit ab ${Math.floor(res.half) + 1}`);

  // --- Werte-Editor
  const ed = $('#editor');
  ed.replaceChildren();
  const editable = r.parties.filter(p => p !== 'Sonstige');
  for (const p of editable) {
    const inp = el('input', { type: 'number', step: '0.5', min: '0', max: '100', inputmode: 'decimal', 'aria-label': `${partyName(p)} in Prozent` });
    inp.value = values[p] != null ? (Math.round(values[p] * 10) / 10) : '';
    inp.addEventListener('change', () => {
      const nv = { ...currentValues().values };
      const x = parseFloat(String(inp.value).replace(',', '.'));
      if (isFinite(x)) nv[p] = Math.max(0, Math.min(100, x)); else delete nv[p];
      state.source = { kind: 'custom', values: nv };
      renderCoalitions(); renderTrend(); renderTable();
    });
    const out = !(values[p] >= THRESHOLD);
    ed.append(el('div', { class: 'ed-row' + (out ? ' out' : ''), style: { '--c': pcolor(p) } },
      el('span', { class: 'sw' }), el('span', { text: partyName(p) }), inp,
      el('span', { class: 'seats', text: out ? '—' : String(res.seatMap[p]) })));
  }
  const near = editable.filter(p => values[p] != null && values[p] < THRESHOLD && values[p] >= 3.5);
  ed.append(el('div', { class: 'ed-note', text:
    'Werte sind editierbar: so lassen sich eigene Szenarien durchrechnen.' +
    (near.length ? ` An der Hürde: ${near.map(p => `${partyName(p)} (${fPct(values[p])} %)`).join(', ')}.` : '') +
    (state.region === 'bund' ? ' Grundmandatsklausel und Überhang nicht berücksichtigt.' : '') }));

  // --- Liste
  const list = $('#coal-list');
  list.replaceChildren();
  const maj = res.list.filter(c => c.needed).sort(bySize);
  const nearMiss = res.list.filter(c => !c.majority && c.members.length <= 3 && c.members.length >= 2 && c.seats >= res.half - res.seats * 0.05)
    .sort((a, b) => b.seats - a.seats).slice(0, 4);
  const row = (c, weak) => {
    const margin = c.seats - (Math.floor(res.half) + 1);
    const node = el('div', {
      class: 'coal' + (weak ? ' weak' : '') + (state.pinned === c.key ? ' pinned' : ''), tabindex: '0', role: 'button',
      'aria-pressed': String(state.pinned === c.key),
      onclick: () => { state.pinned = state.pinned === c.key ? null : c.key; renderCoalitions(); },
      onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); node.click(); } },
    },
      el('div', { class: 'c-name' }, el('span', { text: coalName(c.members) }),
        c.members.length === 1 && c.majority ? el('span', { class: 'badge', text: 'absolute Mehrheit' }) : null),
      el('div', { class: 'c-seats' }, String(c.seats), el('small', { text: ` / ${res.seats}` })),
      el('div', { class: 'c-parties' }, c.members.map(p => el('span', { style: { '--c': pcolor(p) }, text: `${partyName(p)} ${res.seatMap[p]}` }))),
      el('div', { class: 'c-margin', text: margin >= 0 ? `+${margin} über Mehrheit` : `${-margin} fehlen` }),
      el('div', { class: 'bar' },
        c.members.map(p => el('i', { style: { '--c': pcolor(p), width: (res.seatMap[p] / res.seats * 100) + '%' } })),
        el('span', { class: 'rest' }), el('span', { class: 'half' })));
    return node;
  };
  if (!res.qual.length) { list.append(el('p', { class: 'empty', text: 'Keine Werte vorhanden.' })); return; }
  if (!maj.length) list.append(el('p', { class: 'empty', text: 'Keine Koalition mit bis zu vier Parteien hätte eine Mehrheit.' }));
  for (const [size, group] of d3.groups(maj, c => c.members.length)) {
    list.append(el('div', { class: 'coal-group', text: `${SIZE_LABEL[size]} · ${group.length} ${group.length === 1 ? 'Mehrheit' : 'Mehrheiten'}` }));
    group.forEach(c => list.append(row(c, false)));
  }
  if (nearMiss.length) {
    list.append(el('div', { class: 'coal-group', text: 'Knapp verfehlt' }));
    nearMiss.forEach(c => list.append(row(c, true)));
  }
}

// ---------------------------------------------------------------- Tabelle
function pollMajorities(p, seats) {
  const res = analyze(p.v, seats);
  return res.list.filter(c => c.needed && c.members.length <= 3).sort(bySize);
}
function renderTable() {
  const r = R();
  const [t0, t1] = state.win;
  const rows = r.polls.filter(p => p.t >= t0 && p.t <= t1).reverse();
  const cols = r.parties.filter(p => rows.some(x => x.v[p] != null));
  const isBund = state.region === 'bund';
  const sel = state.source.kind === 'poll' ? state.source.poll : null;

  const thead = el('thead', null, el('tr', null,
    el('th', { class: 'l', text: 'Datum' }), el('th', { class: 'l', text: 'Institut' }),
    cols.map(p => el('th', null, el('span', { class: 'k', style: { '--c': pcolor(p) } }), partyName(p))),
    el('th', { text: 'Befragte' }), el('th', { class: 'l', text: 'Mehrheiten (bis 3 Parteien)' })));
  const tbody = el('tbody');
  for (const p of rows.slice(0, state.tableLimit)) {
    const top = d3.max(cols.filter(c => c !== 'Sonstige'), c => p.v[c] ?? -1);
    const maj = pollMajorities(p, r.seats);
    const tr = el('tr', {
      class: p === sel ? 'sel' : null, tabindex: '0',
      onclick: () => { state.source = { kind: 'poll', poll: p }; state.pinned = null; renderCoalitions(); renderTrend(); renderTable(); $('#coal-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
      onkeydown: e => { if (e.key === 'Enter') tr.click(); },
    },
      el('td', { class: 'l', text: fmtDate(new Date(p.t)) }),
      el('td', { class: 'l inst', title: [p.inst, p.client, p.method && `Methode ${p.method}`].filter(Boolean).join(' · ') },
        p.inst, !isBund && p.client ? el('small', { text: p.client }) : null),
      cols.map(c => el('td', { class: p.v[c] == null ? 'dim' : (p.v[c] === top && c !== 'Sonstige' ? 'max' : null), text: p.v[c] == null ? '–' : fPct(p.v[c]) })),
      el('td', { class: 'dim', text: p.n ? fmtInt(p.n) : '–' }),
      el('td', { class: 'l' }, el('div', { class: 'chips' },
        maj.length ? maj.slice(0, 4).map(c => el('span', { class: 'chip', title: `${coalName(c.members)} · ${c.seats} von ${r.seats} Sitzen` },
          el('span', { class: 'dots' }, c.members.map(m => el('i', { style: { '--c': pcolor(m) } }))), coalName(c.members)))
          : el('span', { class: 'dim', text: 'keine' }),
        maj.length > 4 ? el('span', { class: 'chip', text: `+${maj.length - 4}` }) : null)));
    tbody.append(tr);
  }
  const box = $('#table');
  box.replaceChildren(el('table', { class: 'polls' }, thead, tbody));
  const more = el('div', { class: 'more' }, `${fmtInt(Math.min(state.tableLimit, rows.length))} von ${fmtInt(rows.length)} Umfragen im Zeitraum`);
  if (rows.length > state.tableLimit) more.append(el('button', { class: 'btn', type: 'button', text: 'Mehr anzeigen', onclick: () => { state.tableLimit += 80; renderTable(); } }));
  box.append(more);
}

// ---------------------------------------------------------------- Koalitionsverlauf
function coalitionHistory(r) {
  const S = r.S, n = S.grid.length;
  const main = r.parties.filter(p => p !== 'Sonstige');
  const qualSum = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (const p of main) { const v = S.v[p][i]; if (v != null && v >= THRESHOLD) qualSum[i] += v; }
  const series = members => {
    const share = new Array(n).fill(null), needed = new Array(n).fill(false), below = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      if (!qualSum[i]) continue;
      // Ohne Daten für einen Partner (vor seiner ersten / nach seiner letzten Umfrage) kein Wert
      if (members.some(p => S.v[p][i] == null)) continue;
      // Partner unter 5 % sind nicht im Parlament und zählen 0 – die Linie läuft weiter
      const out = members.filter(p => S.v[p][i] < THRESHOLD);
      const sh = d3.sum(members, p => (S.v[p][i] >= THRESHOLD ? S.v[p][i] : 0)) / qualSum[i] * 100;
      share[i] = sh;
      if (out.length) below[i] = out;
      // Mehrheit, bei der jede Partei im Parlament ist und gebraucht wird
      needed[i] = !out.length && sh > 50 && members.every(p => sh - S.v[p][i] / qualSum[i] * 100 <= 50);
    }
    return { share, needed, below };
  };
  // Kandidaten: alle 1–3er-Kombinationen der Parteien, die je über 5 % lagen
  const relevant = main.filter(p => S.v[p].some(v => v != null && v >= THRESHOLD));
  const cands = [];
  const rec = (start, acc) => {
    if (acc.length) cands.push([...acc]);
    if (acc.length === 3) return;
    for (let i = start; i < relevant.length; i++) rec(i + 1, [...acc, relevant[i]]);
  };
  rec(0, []);
  const [t0, t1] = state.win;
  const inWin = d3.range(n).filter(i => S.grid[i] >= t0 && S.grid[i] <= t1);
  const out = [];
  for (const members of cands) {
    const sr = series(members);
    let majW = 0, last = null;
    for (const i of inWin) { if (sr.needed[i]) majW++; if (sr.share[i] != null) last = sr.share[i]; }
    out.push({ members: [...members].sort((a, b) => SEAT_ORDER.indexOf(a) - SEAT_ORDER.indexOf(b)), key: keyOf(members), ...sr, majW, last, named: NAMED_MAP.has(keyOf(members)) });
  }
  // Wenige Partner zuerst, benannte Bündnisse vor unbenannten, dann nach Dauer der Mehrheit
  out.sort((a, b) => a.members.length - b.members.length || b.named - a.named || b.majW - a.majW);
  return { out, inWin, qualSum };
}

const slotOf = {}; // region -> Map(key -> slot) – Farbe folgt der Koalition, nicht dem Rang
function renderHistory() {
  const r = R();
  const { out, inWin } = coalitionHistory(r);
  const S = r.S;
  const byKey = new Map(out.map(c => [c.key, c]));

  // Picker-Kandidaten: benannte mit Mehrheit im Zeitraum + Top der übrigen
  const cands = out.filter(c => c.members.length >= 2 && c.majW > 0).slice(0, 14);
  if (!state.picks[state.region]) {
    state.picks[state.region] = cands.slice(0, 5).map(c => c.key);
  }
  let picks = state.picks[state.region].filter(k => byKey.has(k));
  const smap = (slotOf[state.region] ||= new Map());
  for (const k of [...smap.keys()]) if (!picks.includes(k)) smap.delete(k);
  for (const k of picks) if (!smap.has(k)) { const used = new Set(smap.values()); smap.set(k, [0, 1, 2, 3, 4, 5, 6, 7].find(s => !used.has(s))); }

  const pk = $('#coal-picker');
  pk.replaceChildren();
  const pickSet = new Set(picks);
  for (const c of [...cands, ...picks.map(k => byKey.get(k)).filter(c => !cands.includes(c))]) {
    const on = pickSet.has(c.key);
    pk.append(el('button', {
      class: 'pick', type: 'button', 'aria-pressed': String(on), style: { '--k': on ? coalColor(smap.get(c.key)) : 'transparent' },
      title: on ? 'Ausblenden' : (picks.length >= 8 ? 'Maximal 8 Koalitionen gleichzeitig' : 'Einblenden'),
      onclick: () => {
        const cur = state.picks[state.region];
        if (on) state.picks[state.region] = cur.filter(k => k !== c.key);
        else if (cur.length < 8) state.picks[state.region] = [...cur, c.key];
        renderHistory();
      },
    }, el('span', { class: 'key' }), el('span', { class: 'dots' }, c.members.map(m => el('i', { style: { '--c': pcolor(m) } }))), coalName(c.members)));
  }

  // --- Liniendiagramm
  const box = $('#history');
  box.replaceChildren();
  const W = box.clientWidth || 800, narrow = W < 640, H = narrow ? 280 : 340;
  const shown = picks.map(k => byKey.get(k));
  const needR = endLabelW(shown.map(c => coalName(c.members))) + 16;
  const endLabels = needR <= W * 0.36; // zu lang → keine Endbeschriftung, Farbschlüssel im Picker
  const m = { t: 14, r: Math.ceil(endLabels ? needR : 12), b: 26, l: 34 };
  const [t0, t1] = state.win;
  const x = d3.scaleUtc([t0, t1], [m.l, W - m.r]);
  let lo = 35, hi = 65;
  for (const c of shown) for (const i of inWin) { const v = c.share[i]; if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
  const y = d3.scaleLinear([Math.floor((lo - 2) / 5) * 5, Math.ceil((hi + 2) / 5) * 5], [H - m.b, m.t]);
  const svg = d3.select(box).append('svg').attr('width', W).attr('height', H);
  svg.append('rect').attr('x', m.l).attr('width', W - m.l - m.r).attr('y', y(y.domain()[1])).attr('height', y(50) - y(y.domain()[1]))
    .attr('fill', css('--text')).attr('opacity', 0.035);
  const ticks = y.ticks(6);
  svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'gridline').attr('x1', m.l).attr('x2', W - m.r).attr('y1', d => y(d)).attr('y2', d => y(d));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ticks).tickSize(0).tickFormat(d => d + ' %'))
    .call(g => g.select('.domain').remove()).selectAll('text').attr('dx', -4);
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSizeOuter(0).tickFormat(multiTime));
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(50)).attr('y2', y(50)).attr('stroke', css('--majority-line')).attr('stroke-width', 1.5);
  const majLabel = svg.append('text').attr('x', m.l + 6).attr('y', y(50) - 6).attr('fill', css('--text-2')).attr('font-size', 11).attr('font-weight', 600)
    .attr('stroke', css('--surface')).attr('stroke-width', 4).attr('paint-order', 'stroke').text('Mehrheit');
  const g = svg.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
  const labels = [];
  const idx = inWin;
  for (const c of shown) {
    const col = coalColor(smap.get(c.key));
    drawSeries(g, idx, i => c.share[i], i => x(S.grid[i]), y, col);
    const lastI = [...idx].reverse().find(i => c.share[i] != null);
    // Endbeschriftung nur für Linien, die bis ans Ende des Zeitraums reichen
    if (lastI != null && S.grid[lastI] >= t0 + (t1 - t0) * 0.9) labels.push({ c, col, y: y(c.share[lastI]), y0: y(c.share[lastI]), x: x(S.grid[lastI]), v: c.share[lastI] });
  }
  majLabel.raise();
  relaxLabels(labels, 15, m.t, H - m.b);
  for (const L of endLabels ? labels : []) {
    svg.append('path').attr('d', `M${L.x + 3},${L.y0} L${W - m.r + 6},${L.y}`).attr('stroke', L.col).attr('stroke-width', 1).attr('fill', 'none').attr('opacity', .6);
    const t = svg.append('text').attr('class', 'end-label').attr('x', W - m.r + 10).attr('y', L.y).attr('dy', '0.35em');
    t.append('tspan').text(coalName(L.c.members) + ' ');
    t.append('tspan').attr('class', 'v').text(fPct(L.v));
  }
  if (!shown.length) svg.append('text').attr('x', (W) / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('fill', css('--text-3')).text('Oben Koalitionen auswählen');
  const cross = svg.append('line').attr('class', 'crosshair').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('pointermove', evt => {
      const [mx] = d3.pointer(evt);
      const t = x.invert(mx).getTime();
      const i = d3.bisectLeft(S.grid, t);
      const j = i > 0 && (i >= S.grid.length || t - S.grid[i - 1] < S.grid[i] - t) ? i - 1 : Math.min(i, S.grid.length - 1);
      cross.style('display', null).attr('x1', x(S.grid[j])).attr('x2', x(S.grid[j]));
      const rows = shown.map(c => ({ c, v: c.share[j] })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1))
        .map(({ c, v }) => ({ color: coalColor(smap.get(c.key)), value: v == null ? '–' : fPct(v) + ' %',
          label: coalName(c.members) + (c.below[j] ? ` (${c.below[j].map(p => partyName(p)).join(', ')} unter 5 %)` : '') }));
      showTip(evt, fmtDateLong(new Date(S.grid[j])), 'Anteil an Stimmen der Parteien über 5 %', rows);
    })
    .on('pointerleave', () => { cross.style('display', 'none'); hideTip(); });

  renderStrip(out, inWin, S);
}

function renderStrip(out, inWin, S) {
  const rowsData = out.filter(c => c.majW > 0).slice(0, 12);
  const box = $('#strip');
  box.replaceChildren();
  const W = box.clientWidth || 800, narrow = W < 640;
  const maxL = Math.floor(W * 0.42);
  const rowH = 22, m = { t: 4, r: narrow ? 8 : 20, b: 24, l: Math.ceil(Math.min(maxL, (d3.max(rowsData, c => textW(coalName(c.members), 500)) || 60) + 12)) };
  const H = m.t + m.b + rowsData.length * rowH;
  const [t0, t1] = state.win;
  const x = d3.scaleUtc([t0, t1], [m.l, W - m.r]);
  const svg = d3.select(box).append('svg').attr('width', W).attr('height', Math.max(H, 60));
  if (!rowsData.length) {
    svg.append('text').attr('x', W / 2).attr('y', 30).attr('text-anchor', 'middle').attr('fill', css('--text-3')).text('Keine Mehrheiten im Zeitraum');
  }
  const bucket = v => (v >= 60 ? 4 : v >= 55 ? 3 : v >= 52 ? 2 : 1);
  const step = S.grid.length > 1 ? S.grid[1] - S.grid[0] : 7 * DAY;
  rowsData.forEach((c, ri) => {
    const yy = m.t + ri * rowH;
    svg.append('rect').attr('x', m.l).attr('y', yy + 3).attr('width', W - m.l - m.r).attr('height', rowH - 6).attr('rx', 3).attr('fill', css('--surface-2'));
    const lab = svg.append('text').attr('class', 'strip-label').attr('x', m.l - 10).attr('y', yy + rowH / 2).attr('dy', '0.35em').attr('text-anchor', 'end');
    const full = coalName(c.members);
    lab.text(truncate(full, m.l - 12, 500));
    lab.append('title').text(full);
    // Läufe zusammenfassen
    let runStart = null, runB = 0;
    const flush = (endI) => {
      if (runStart == null) return;
      const xa = x(Math.max(t0, S.grid[runStart] - step / 2)), xb = x(Math.min(t1, S.grid[endI] + step / 2));
      svg.append('rect').attr('x', xa).attr('y', yy + 3).attr('width', Math.max(1, xb - xa)).attr('height', rowH - 6)
        .attr('fill', css(`--s-${runB}`));
      runStart = null;
    };
    let prevI = null;
    for (const i of inWin) {
      const v = c.share[i];
      const b = c.needed[i] ? bucket(v) : -1;
      if (runStart != null && (b !== runB)) flush(prevI);
      if (b >= 0 && runStart == null) { runStart = i; runB = b; }
      prevI = i;
    }
    flush(prevI);
  });
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b + 2})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSize(0).tickPadding(6).tickFormat(multiTime)).call(g => g.select('.domain').remove());
  const cross = svg.append('line').attr('class', 'crosshair').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
    .on('pointermove', evt => {
      const [mx, my] = d3.pointer(evt);
      const ri = Math.floor((my - m.t) / rowH);
      const c = rowsData[ri]; if (!c) return hideTip();
      const t = x.invert(mx).getTime();
      const i = Math.min(S.grid.length - 1, Math.max(0, d3.bisectLeft(S.grid, t)));
      cross.style('display', null).attr('x1', mx).attr('x2', mx);
      const v = c.share[i];
      const status = v == null ? 'Keine Daten' : c.below[i] ? `${c.below[i].map(p => partyName(p)).join(', ')} unter 5 %` : c.needed[i] ? 'Mehrheit' : v > 50 ? 'Kleinere Koalition reicht bereits' : 'Keine Mehrheit';
      showTip(evt, coalName(c.members), fmtDateLong(new Date(S.grid[i])), [{ value: v == null ? '–' : fPct(v) + ' %', label: status }]);
    })
    .on('pointerleave', () => { cross.style('display', 'none'); hideTip(); });

  const lg = $('#strip-legend');
  lg.replaceChildren(
    el('span', null, el('i', { style: { '--c': css('--s-1') } }), '50–52 %'),
    el('span', null, el('i', { style: { '--c': css('--s-2') } }), '52–55 %'),
    el('span', null, el('i', { style: { '--c': css('--s-3') } }), '55–60 %'),
    el('span', null, el('i', { style: { '--c': css('--s-4') } }), 'über 60 %'));
}

// ---------------------------------------------------------------- Hauseffekte
function renderHouse() {
  const r = R();
  const [t0, t1] = state.win;
  const polls = r.all.filter(p => p.t >= t0 && p.t <= t1);
  const parties = r.parties.filter(p => p !== 'Sonstige' && polls.some(x => x.v[p] != null));
  const minN = state.region === 'bund' ? 5 : 3;
  const groups = d3.groups(polls, p => p.inst).filter(([, ps]) => ps.length >= minN).sort((a, b) => b[1].length - a[1].length);
  $('#house-sub').textContent = `Mittlere Abweichung jedes Instituts vom Durchschnitt aller Institute, in Prozentpunkten (Zeitraum oben; Institute mit mindestens ${minN} Umfragen). Rot: Partei wird höher gemessen, Blau: niedriger.`;
  const box = $('#house');
  if (!groups.length) { box.replaceChildren(el('p', { class: 'empty', text: 'Zu wenige Umfragen im Zeitraum.' })); return; }
  const neg = d3.color(css('--d-neg')), mid = d3.color(css('--d-mid')), pos = d3.color(css('--d-pos'));
  const scale = d3.scaleLinear([-4, 0, 4], [neg, mid, pos]).interpolate(d3.interpolateLab).clamp(true);
  const thead = el('thead', null, el('tr', null, el('th', { class: 'l', text: 'Institut' }), el('th', { text: 'Umfragen' }),
    parties.map(p => el('th', { style: { 'text-align': 'center' } }, el('span', { class: 'k', style: { '--c': pcolor(p) } }), partyName(p)))));
  const tbody = el('tbody');
  for (const [inst, ps] of groups) {
    tbody.append(el('tr', null, el('td', { class: 'l', text: inst }), el('td', { class: 'dim', text: fmtInt(ps.length) }),
      parties.map(p => {
        const res = ps.filter(x => x.v[p] != null).map(x => x.v[p] - valueAt(r.base, p, x.t)).filter(Number.isFinite);
        if (res.length < Math.min(3, minN)) return el('td', { class: 'cell na', text: '–' });
        const mres = d3.mean(res);
        const bg = scale(mres);
        const lum = d3.lab(bg).l;
        return el('td', { class: 'cell', style: { background: bg, color: lum > 60 ? '#191919' : '#f5f5f5' }, title: `${inst}: ${partyName(p)} ${fSigned(mres)} Pp. (n = ${res.length})`, text: fSigned(mres) });
      })));
  }
  box.replaceChildren(el('table', { class: 'house' }, thead, tbody));
}

// ---------------------------------------------------------------- Fußzeile
function renderFoot() {
  const gen = RAW.generated ? fmtDateLong(new Date(RAW.generated.slice(0, 10) + 'T00:00:00Z')) : '–';
  const dropTxt = dropped.bund + dropped.laender;
  $('#foot').replaceChildren(
    el('div', null, el('h4', { text: 'Daten' }), el('p', null,
      `Quelle: wahlrecht.de, zuletzt abgerufen am ${gen}. ${fmtInt(dropTxt)} Zeilen mit unplausibler Summe (unter 88 % oder über 105 %) sind ausgeblendet, meist Parserfehler in alten Landtagstabellen.`)),
    el('div', null, el('h4', { text: 'Aktualisieren' }), el('p', null,
      'Im Projektordner ', el('code', { text: 'nu update.nu' }), ' ausführen. Das Skript scrapt Bund und Länder parallel und schreibt ', el('code', { text: 'viz/data.js' }), ' neu. Danach die Seite neu laden.')),
    el('div', null, el('h4', { text: 'Methodik' }), el('p', null,
      'Durchschnitt: Gauß-gewichteter Mittelwert über alle Institute. Sitze: Sainte-Laguë auf die Parteien ab 5 %, Regelgröße des Parlaments. Koalitionen bis vier Parteien, und nur solche, in denen jede Partei für die Mehrheit gebraucht wird.')));
}

// ---------------------------------------------------------------- Gesamt
function renderAll(opts = {}) {
  CSS = null;
  const open = $('#inst-filter').open;
  renderControls();
  if (opts.keepFilterOpen) $('#inst-filter').open = open;
  renderTiles();
  renderTrend();
  if (!opts.skipOverview) renderOverview();
  renderCoalitions();
  renderTable();
  renderHistory();
  renderHouse();
}

$('#coal-reset').addEventListener('click', () => { state.source = { kind: 'avg', t: null }; state.pinned = null; renderCoalitions(); renderTrend(); renderTable(); });
$('#theme').addEventListener('click', () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('wahl-theme', root.dataset.theme); } catch (_) { /* egal */ }
  renderAll();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => renderAll());
document.addEventListener('click', e => { const d = $('#inst-filter'); if (d.open && !d.contains(e.target)) d.open = false; });
let rzT = null, lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rzT); rzT = setTimeout(() => renderAll(), 150); });

renderFoot();
applyRange();
renderAll();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => renderAll());
})();
