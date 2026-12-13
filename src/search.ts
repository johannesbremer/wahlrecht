// Alles, was man auf der Seite auswählen kann, steht als Suchparameter in der URL –
// so lässt sich jede Ansicht teilen und mit Zurück/Vor durchblättern.
// Das Parlament selbst ist der Pfad: /  (Bundestag), /bayern, /nrw, …
import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { PARTIES, PARTY_SLUG, RANGES, SLUG_PARTY, keyOf, type RangeKey } from './lib/const';
import type { Values } from './lib/data';

export interface Search {
  /** Zeitraum-Voreinstellung (Standard 4J) */
  zeitraum?: RangeKey;
  /** frei gewählter Zeitraum (Brush), JJJJ-MM-TT – hat Vorrang vor `zeitraum` */
  von?: string;
  bis?: string;
  /** ausgeschlossene Institute, kommagetrennt (Slugs) */
  ohne?: string;
  /** im Trend ausgeblendete Parteien; fehlt = Standard (Sonstige + unter 5 %), leer = keine */
  ausgeblendet?: string;
  /** Koalitionsrechnung für den Durchschnitt an diesem Tag … */
  stichtag?: string;
  /** … für eine einzelne Umfrage … */
  umfrage?: string;
  /** … oder für eigene Werte: "union:30,spd:18.5,…" */
  szenario?: string;
  /** hervorgehobene Koalition: "spd-union" */
  koalition?: string;
  /** Koalitionen im Zeitverlauf: "spd-union,gruene-union"; fehlt = Standard, leer = keine */
  verlauf?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUGS = /^[a-z0-9-]+(,[a-z0-9-]+)*$/;
const RANGE_KEYS = new Set<string>(RANGES.map(r => r[0]));

export function validateSearch(raw: Record<string, unknown>): Search {
  const str = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string) : typeof raw[k] === 'number' ? String(raw[k]) : undefined);
  const s: Search = {};
  const z = str('zeitraum'); if (z && RANGE_KEYS.has(z)) s.zeitraum = z as RangeKey;
  const von = str('von'), bis = str('bis');
  if (von && bis && DATE.test(von) && DATE.test(bis) && von < bis) { s.von = von; s.bis = bis; }
  const ohne = str('ohne'); if (ohne && SLUGS.test(ohne)) s.ohne = ohne;
  const aus = str('ausgeblendet'); if (aus != null && (aus === '' || SLUGS.test(aus))) s.ausgeblendet = aus;
  const st = str('stichtag'), um = str('umfrage'), sz = str('szenario');
  // höchstens eine Quelle für die Koalitionsrechnung
  if (sz && /^[a-z]+:\d+(\.\d+)?(,[a-z]+:\d+(\.\d+)?)*$/.test(sz)) s.szenario = sz;
  else if (um && /^[a-z0-9-]+$/.test(um)) s.umfrage = um;
  else if (st && DATE.test(st)) s.stichtag = st;
  const k = str('koalition'); if (k && /^[a-z]+(-[a-z]+)*$/.test(k)) s.koalition = k;
  const v = str('verlauf'); if (v != null && (v === '' || /^[a-z]+(-[a-z]+)*(,[a-z]+(-[a-z]+)*)*$/.test(v))) s.verlauf = v;
  return s;
}

// Lesbare URLs: Kommas und Doppelpunkte nicht prozentkodieren
const enc = (s: string) => encodeURIComponent(s).replace(/%2C/g, ',').replace(/%3A/g, ':');
export function stringifySearch(obj: Record<string, unknown>) {
  const parts = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${enc(k)}=${enc(String(v))}`);
  return parts.length ? '?' + parts.join('&') : '';
}
export function parseSearch(str: string): Record<string, unknown> {
  return Object.fromEntries(new URLSearchParams(str.startsWith('?') ? str.slice(1) : str));
}

// ---------------------------------------------------------------- Kodierung
const order = (p: string) => PARTIES.indexOf(p);
export const partiesToParam = (ps: Iterable<string>) => [...ps].sort((a, b) => order(a) - order(b)).map(p => PARTY_SLUG[p]).join(',');
export const paramToParties = (s: string) => s.split(',').map(x => SLUG_PARTY[x]).filter(Boolean);

/** interner Koalitionsschlüssel ("CDU/CSU|SPD") <-> URL-Form ("union-spd") */
export const coalToParam = (key: string) => key.split('|').sort((a, b) => order(a) - order(b)).map(p => PARTY_SLUG[p]).join('-');
export const paramToCoal = (s: string) => {
  const ms = s.split('-').map(x => SLUG_PARTY[x]);
  return ms.every(Boolean) ? keyOf(ms) : null;
};

export const valuesToParam = (v: Values) =>
  PARTIES.filter(p => v[p] != null).map(p => `${PARTY_SLUG[p]}:${Math.round(v[p] * 10) / 10}`).join(',');
export function paramToValues(s: string): Values {
  const out: Values = {};
  for (const kv of s.split(',')) {
    const [k, x] = kv.split(':');
    const p = SLUG_PARTY[k];
    if (p && isFinite(+x)) out[p] = Math.min(100, +x);
  }
  return out;
}

/** Suchparameter ändern, ohne zur Seite oben zu springen */
export function useSetSearch() {
  const navigate = useNavigate();
  return useCallback((fn: (prev: Search) => Search, opts: { replace?: boolean } = {}) => {
    navigate({ to: '.', search: fn as never, resetScroll: false, replace: opts.replace });
  }, [navigate]);
}

/** Eine Koalitionsquelle setzen und die beiden anderen entfernen */
export const sourceParams = (s: Pick<Search, 'stichtag' | 'umfrage' | 'szenario'>) =>
  ({ stichtag: s.stichtag, umfrage: s.umfrage, szenario: s.szenario });
