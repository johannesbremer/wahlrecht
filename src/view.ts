// Leitet aus Route (Parlament) und Suchparametern den kompletten Ansichtszustand ab.
import { useMemo } from 'react';
import { DAY, DEFAULT_RANGE, RANGES, THRESHOLD, type RangeKey } from './lib/const';
import type { Poll, Values } from './lib/data';
import { fmtDate, fmtDateLong, fmtInt, parseIso } from './lib/format';
import { analyze, coalitionHistory, coalitionSlots, regionData, snapshotAt, valueAt } from './lib/model';
import { paramToCoal, paramToParties, paramToValues, type Search } from './search';

export type Source =
  | { kind: 'avg'; t: number | null }
  | { kind: 'poll'; poll: Poll }
  | { kind: 'custom'; values: Values };

export function pollLabel(p: Poll) {
  const bits = [p.inst];
  if (p.client) bits.push(p.client);
  bits.push(`veröffentlicht ${fmtDate(p.t)}`);
  if (p.n) bits.push(`${fmtInt(p.n)} Befragte`);
  return 'Einzelumfrage: ' + bits.join(' · ');
}

export function useView(region: string, search: Search) {
  // Institutsfilter: Slugs -> Namen; alle ausgeschlossen = keiner ausgeschlossen
  const excluded = useMemo(() => {
    const insts = regionData(region).insts;
    const slugs = new Set((search.ohne ?? '').split(',').filter(Boolean));
    const names = insts.filter(i => slugs.has(i.slug)).map(i => i.name);
    return new Set(names.length >= insts.length ? [] : names);
  }, [region, search.ohne]);
  const r = useMemo(() => regionData(region, excluded), [region, excluded]);

  const range: RangeKey | 'custom' = search.von && search.bis ? 'custom' : (search.zeitraum ?? DEFAULT_RANGE);
  const win = useMemo((): [number, number] => {
    const [lo, hi] = r.extent;
    if (search.von && search.bis) {
      const a = Math.max(lo, parseIso(search.von)), b = Math.min(hi, parseIso(search.bis));
      if (b - a >= 14 * DAY) return [a, b];
    }
    const days = RANGES.find(x => x[0] === (search.zeitraum ?? DEFAULT_RANGE))?.[1] ?? Infinity;
    return [Math.max(lo, hi - days * DAY), hi];
  }, [r, search.zeitraum, search.von, search.bis]);

  // Im Trend ausgeblendete Parteien. Ohne Auswahl gilt der Standard: Sonstige und alle
  // Parteien, deren Durchschnitt am Ende des Zeitraums unter 5 % liegt (oder fehlt).
  const hidden = useMemo(() => {
    if (search.ausgeblendet != null) return new Set(paramToParties(search.ausgeblendet));
    return new Set(r.parties.filter(p => p === 'Sonstige' || !((valueAt(r.S, p, win[1]) ?? -1) >= THRESHOLD)));
  }, [r, win, search.ausgeblendet]);

  const source = useMemo((): Source => {
    if (search.szenario) return { kind: 'custom', values: paramToValues(search.szenario) };
    const poll = search.umfrage ? r.byId.get(search.umfrage) : undefined;
    if (poll) return { kind: 'poll', poll };
    return { kind: 'avg', t: search.stichtag ? Math.min(r.extent[1], Math.max(r.extent[0], parseIso(search.stichtag))) : null };
  }, [r, search.szenario, search.umfrage, search.stichtag]);

  const current = useMemo(() => {
    if (source.kind === 'poll') return { values: { ...source.poll.v }, label: pollLabel(source.poll) };
    if (source.kind === 'custom') return { values: { ...source.values }, label: 'Eigenes Szenario (frei bearbeitet)' };
    const t = source.t ?? win[1];
    return { values: snapshotAt(r.S, r.parties, t), label: `Gleitender Durchschnitt am ${fmtDateLong(t)}` };
  }, [r, source, win]);
  const analysis = useMemo(() => analyze(current.values, r.seats), [current, r.seats]);
  const pinned = search.koalition ? paramToCoal(search.koalition) : null;

  const hist = useMemo(() => coalitionHistory(r, win), [r, win]);
  const picks = useMemo(() => {
    if (search.verlauf == null) return hist.cands.slice(0, 5).map(c => c.key);
    const keys = search.verlauf.split(',').filter(Boolean).map(paramToCoal).filter((k): k is string => !!k && hist.byKey.has(k));
    return [...new Set(keys)].slice(0, 8);
  }, [hist, search.verlauf]);
  const slots = useMemo(() => coalitionSlots(region, picks), [region, picks]);

  return { region, r, excluded, range, win, hidden, source, current, analysis, pinned, hist, picks, slots };
}
export type View = ReturnType<typeof useView>;
