import * as d3 from 'd3';
import { useState } from 'react';
import { coalName, partyName } from '../lib/const';
import type { Poll } from '../lib/data';
import { pvar } from '../lib/dom';
import { fPct, fmtDate, fmtInt } from '../lib/format';
import { pollMajorities } from '../lib/model';
import { sourceParams, useSetSearch } from '../search';
import type { View } from '../view';

type CSS = React.CSSProperties & Record<`--${string}`, string>;

export function PollTable({ view }: { view: View }) {
  const setSearch = useSetSearch();
  const [limit, setLimit] = useState(40);
  const { r, region, win, source } = view;
  const rows = r.polls.filter(p => p.t >= win[0] && p.t <= win[1]).reverse();
  const cols = r.parties.filter(p => rows.some(x => x.v[p] != null));
  const isBund = region === 'bund';
  const sel = source.kind === 'poll' ? source.poll : null;
  const pick = (p: Poll) => {
    setSearch(prev => ({ ...prev, ...sourceParams({ umfrage: p.id }), koalition: undefined }));
    document.getElementById('coal-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>Alle Umfragen</h2>
          <p className="sub">Neueste zuerst. Die Spalte rechts listet die Mehrheiten jeder Umfrage (bis drei Parteien, jede Partei wird gebraucht). Zeile anklicken, um sie oben zu analysieren.</p>
        </div>
      </header>
      <div id="table" className="table-wrap">
        <table className="polls">
          <thead>
            <tr>
              <th className="l">Datum</th><th className="l">Institut</th>
              {cols.map(p => <th key={p}><span className="k" style={{ '--c': pvar(p) } as CSS} />{partyName(p, region)}</th>)}
              <th>Befragte</th><th className="l">Mehrheiten (bis 3 Parteien)</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map(p => {
              const top = d3.max(cols.filter(c => c !== 'Sonstige'), c => p.v[c] ?? -1);
              const maj = pollMajorities(p, r.seats);
              return (
                <tr key={p.id} className={p === sel ? 'sel' : undefined} tabIndex={0} onClick={() => pick(p)} onKeyDown={e => { if (e.key === 'Enter') pick(p); }}>
                  <td className="l">{fmtDate(p.t)}</td>
                  <td className="l inst" title={[p.inst, p.client, p.method && `Methode ${p.method}`].filter(Boolean).join(' · ')}>
                    {p.inst}{!isBund && p.client ? <small>{p.client}</small> : null}
                  </td>
                  {cols.map(c => <td key={c} className={p.v[c] == null ? 'dim' : (p.v[c] === top && c !== 'Sonstige' ? 'max' : undefined)}>{p.v[c] == null ? '–' : fPct(p.v[c])}</td>)}
                  <td className="dim">{p.n ? fmtInt(p.n) : '–'}</td>
                  <td className="l"><div className="chips">
                    {maj.length ? maj.slice(0, 4).map(c => (
                      <span key={c.key} className="chip" title={`${coalName(c.members, region)} · ${c.seats} von ${r.seats} Sitzen`}>
                        <span className="dots">{c.members.map(m => <i key={m} style={{ '--c': pvar(m) } as CSS} />)}</span>{coalName(c.members, region)}
                      </span>
                    )) : <span className="dim">keine</span>}
                    {maj.length > 4 && <span className="chip">+{maj.length - 4}</span>}
                  </div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="more">
          {fmtInt(Math.min(limit, rows.length))} von {fmtInt(rows.length)} Umfragen im Zeitraum
          {rows.length > limit && <button className="btn" type="button" onClick={() => setLimit(limit + 80)}>Mehr anzeigen</button>}
        </div>
      </div>
    </section>
  );
}
