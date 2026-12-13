import { drawHistory, drawStrip } from '../charts/history';
import { coalName } from '../lib/const';
import { cvar, pvar } from '../lib/dom';
import { coalToParam, useSetSearch } from '../search';
import type { View } from '../view';
import { useChart } from './useD3';

type CSS = React.CSSProperties & Record<`--${string}`, string>;

export function HistoryCard({ view }: { view: View }) {
  const setSearch = useSetSearch();
  const { r, region, win, hist, picks, slots } = view;
  const historyRef = useChart((box, W) => drawHistory(box, { hist, S: r.S, picks, slots, win, region, W }), [hist, r, picks, slots, win, region]);
  const stripRef = useChart((box, W) => drawStrip(box, { hist, S: r.S, win, region, W }), [hist, r, win, region]);

  const toggle = (key: string) => {
    const next = picks.includes(key) ? picks.filter(k => k !== key) : picks.length < 8 ? [...picks, key] : picks;
    setSearch(prev => ({ ...prev, verlauf: next.map(coalToParam).join(',') }));
  };
  const pickSet = new Set(picks);
  const buttons = [...hist.cands, ...picks.map(k => hist.byKey.get(k)!).filter(c => c && !hist.cands.includes(c))];
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>Koalitionsmehrheiten im Zeitverlauf</h2>
          <p className="sub">Anteil der Koalition an den Stimmen aller Parteien über 5 % (≈ Sitzanteil). Liegt ein Partner unter 5 %, zählt er nicht mit, weil er nicht im Parlament wäre.</p>
        </div>
      </header>
      <div id="coal-picker" className="picker">
        {buttons.map(c => {
          const on = pickSet.has(c.key);
          return (
            <button key={c.key} className="pick" type="button" aria-pressed={on} style={{ '--k': on ? cvar(slots.get(c.key) ?? 0) : 'transparent' } as CSS}
              title={on ? 'Ausblenden' : (picks.length >= 8 ? 'Maximal 8 Koalitionen gleichzeitig' : 'Einblenden')} onClick={() => toggle(c.key)}>
              <span className="key" />
              <span className="dots">{c.members.map(m => <i key={m} style={{ '--c': pvar(m) } as CSS} />)}</span>
              {coalName(c.members, region)}
            </button>
          );
        })}
      </div>
      <div id="history" className="chart" ref={historyRef} />
      <h3 className="minor">Wann gab es welche Mehrheit?</h3>
      <div id="strip" className="chart" ref={stripRef} />
      <div id="strip-legend" className="legend-row">
        <span><i style={{ '--c': 'var(--s-1)' } as CSS} />50–52 %</span>
        <span><i style={{ '--c': 'var(--s-2)' } as CSS} />52–55 %</span>
        <span><i style={{ '--c': 'var(--s-3)' } as CSS} />55–60 %</span>
        <span><i style={{ '--c': 'var(--s-4)' } as CSS} />über 60 %</span>
      </div>
    </section>
  );
}
