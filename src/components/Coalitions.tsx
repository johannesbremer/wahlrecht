import * as d3 from 'd3';
import { useEffect, useRef } from 'react';
import { drawHemicycle } from '../charts/hemicycle';
import { THRESHOLD, coalName, partyName, passes } from '../lib/const';
import { pvar } from '../lib/dom';
import { fPct } from '../lib/format';
import { SIZE_LABEL, bySize, type Analysis, type Coalition } from '../lib/model';
import { coalToParam, sourceParams, useSetSearch, valuesToParam } from '../search';
import type { View } from '../view';
import { useChart } from './useD3';

type CSS = React.CSSProperties & Record<`--${string}`, string>;

// Zahlenfeld, das erst beim nativen change-Ereignis übernimmt (Enter, Fokuswechsel, Pfeile) –
// nicht bei jedem Tastendruck, sonst springt die URL mitten im Tippen.
function NumberField({ value, label, onCommit }: { value: number | undefined; label: string; onCommit: (v: number | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const commit = useRef(onCommit);
  commit.current = onCommit;
  useEffect(() => {
    const inp = ref.current!;
    const h = () => { const x = parseFloat(inp.value.replace(',', '.')); commit.current(isFinite(x) ? Math.max(0, Math.min(100, x)) : null); };
    inp.addEventListener('change', h);
    return () => inp.removeEventListener('change', h);
  }, []);
  const shown = value != null ? String(Math.round(value * 10) / 10) : '';
  useEffect(() => { if (ref.current && document.activeElement !== ref.current) ref.current.value = shown; }, [shown]);
  return <input ref={ref} type="number" step="0.5" min="0" max="100" inputMode="decimal" aria-label={label} defaultValue={shown} />;
}

export function CoalitionCard({ view }: { view: View }) {
  const setSearch = useSetSearch();
  const { r, region, source, current, analysis: res, pinned } = view;
  const { values } = current;
  const hemiRef = useChart((box, W) => drawHemicycle(box, res, pinned, region, W), [res, pinned, region]);

  const isDefault = source.kind === 'avg' && source.t == null;
  const reset = () => setSearch(prev => ({ ...prev, ...sourceParams({}) }));
  const edit = (p: string, x: number | null) => {
    const nv = { ...values };
    if (x == null) delete nv[p]; else nv[p] = x;
    setSearch(prev => ({ ...prev, ...sourceParams({ szenario: valuesToParam(nv) }) }), { replace: source.kind === 'custom' });
  };
  const pin = (c: Coalition) => setSearch(prev => ({ ...prev, koalition: pinned === c.key ? undefined : coalToParam(c.key) }));

  const editable = r.parties.filter(p => p !== 'Sonstige');
  const near = editable.filter(p => p !== 'SSW' && values[p] != null && values[p] < THRESHOLD && values[p] >= 3.5);

  return (
    <section className="card coal-card" id="coal-card">
      <header className="card-head">
        <div>
          <h2>Mögliche Koalitionen</h2>
          <p className="sub" id="coal-source">{current.label} · {r.seats} Sitze (Regelgröße), Sitzzuteilung nach Sainte-Laguë, 5-%-Hürde{region === 'schleswig-holstein' ? ' (SSW befreit)' : ''}</p>
        </div>
        <div className="coal-tools">
          {!isDefault && <button className="btn ghost" id="coal-reset" type="button" onClick={reset}>Zurück zum Durchschnitt</button>}
        </div>
      </header>
      <div className="coal-grid">
        <div className="coal-left">
          <div id="hemi" className="hemi" ref={hemiRef} />
          <div id="editor" className="editor">
            {editable.map(p => {
              const out = !passes(p, values[p]);
              return (
                <div key={p} className={'ed-row' + (out ? ' out' : '')} style={{ '--c': pvar(p) } as CSS}>
                  <span className="sw" /><span>{partyName(p, region)}</span>
                  <NumberField value={values[p]} label={`${partyName(p, region)} in Prozent`} onCommit={x => edit(p, x)} />
                  <span className="seats">{out ? '—' : String(res.seatMap[p])}</span>
                </div>
              );
            })}
            <div className="ed-note">
              Werte sind editierbar: so lassen sich eigene Szenarien durchrechnen.
              {near.length ? ` An der Hürde: ${near.map(p => `${partyName(p, region)} (${fPct(values[p])} %)`).join(', ')}.` : ''}
              {region === 'bund' ? ' Grundmandatsklausel und Überhang nicht berücksichtigt.' : ''}
            </div>
          </div>
        </div>
        <div className="coal-right">
          <CoalitionList res={res} pinned={pinned} region={region} onPin={pin} onUnpin={() => setSearch(prev => ({ ...prev, koalition: undefined }))} />
        </div>
      </div>
    </section>
  );
}

function CoalitionList({ res, pinned, region, onPin, onUnpin }: { res: Analysis; pinned: string | null; region: string; onPin: (c: Coalition) => void; onUnpin: () => void }) {
  if (!res.qual.length) return <div id="coal-list" className="coal-list"><p className="empty">Keine Werte vorhanden.</p></div>;
  const maj = res.list.filter(c => c.needed).sort(bySize);
  const nearMiss = res.list.filter(c => !c.majority && c.members.length <= 3 && c.members.length >= 2 && c.seats >= res.half - res.seats * 0.05)
    .sort((a, b) => b.seats - a.seats).slice(0, 4);
  const row = (c: Coalition, weak: boolean) => {
    const margin = c.seats - (Math.floor(res.half) + 1);
    const on = pinned === c.key;
    return (
      <div key={c.key + (weak ? '~' : '')} className={'coal' + (weak ? ' weak' : '') + (on ? ' pinned' : '')} tabIndex={0} role="button" aria-pressed={on}
        onClick={() => onPin(c)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPin(c); } }}>
        <div className="c-name"><span>{coalName(c.members, region)}</span>
          {c.members.length === 1 && c.majority && <span className="badge">absolute Mehrheit</span>}</div>
        <div className="c-seats">{c.seats}<small> / {res.seats}</small></div>
        <div className="c-parties">{c.members.map(p => <span key={p} style={{ '--c': pvar(p) } as CSS}>{partyName(p, region)} {res.seatMap[p]}</span>)}</div>
        <div className="c-margin">{margin >= 0 ? `+${margin} über Mehrheit` : `${-margin} fehlen`}</div>
        <div className="bar">
          {c.members.map(p => <i key={p} style={{ '--c': pvar(p), width: (res.seatMap[p] / res.seats * 100) + '%' } as CSS} />)}
          <span className="rest" /><span className="half" />
        </div>
      </div>
    );
  };
  // Die gewählte Koalition bleibt sichtbar, auch wenn sie hier keine Mehrheit hat,
  // eine kleinere Koalition schon reicht oder ein Partner unter 5 % liegt
  const pinnedC = pinned ? res.list.find(c => c.key === pinned) : undefined;
  const listed = pinned != null && [...maj, ...nearMiss].some(c => c.key === pinned);
  let pinnedNote: string | null = null;
  if (pinned && !listed) {
    const members = pinned.split('|');
    const out = members.filter(p => !res.qual.includes(p));
    pinnedNote = pinnedC
      ? (pinnedC.majority ? 'Mehrheit, aber nicht jede Partei wird gebraucht – eine kleinere Koalition reicht bereits.' : 'Keine Mehrheit.')
      : `${coalName(members, region)}: ${out.map(p => partyName(p, region)).join(', ')} unter 5 % – nicht im Parlament.`;
  }
  return (
    <div id="coal-list" className="coal-list">
      {pinned && !listed && <>
        <div className="coal-group">Ausgewählt</div>
        {pinnedC && row(pinnedC, !pinnedC.majority)}
        <p className="empty pinned-note">{pinnedNote}{' '}
          <button className="btn tiny" type="button" onClick={() => onUnpin()}>Auswahl aufheben</button></p>
      </>}
      {!maj.length && <p className="empty">Keine Koalition mit bis zu vier Parteien hätte eine Mehrheit.</p>}
      {d3.groups(maj, c => c.members.length).map(([size, group]) => [
        <div key={'g' + size} className="coal-group">{SIZE_LABEL[size]} · {group.length} {group.length === 1 ? 'Mehrheit' : 'Mehrheiten'}</div>,
        ...group.map(c => row(c, false)),
      ])}
      {nearMiss.length > 0 && <div className="coal-group">Knapp verfehlt</div>}
      {nearMiss.map(c => row(c, true))}
    </div>
  );
}
