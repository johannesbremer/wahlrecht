import * as d3 from 'd3';
import { DAY, partyName } from '../lib/const';
import { pvar } from '../lib/dom';
import { fPct, fSigned } from '../lib/format';
import { valueAt } from '../lib/model';
import { partiesToParam, useSetSearch } from '../search';
import type { View } from '../view';

export function Tiles({ view }: { view: View }) {
  const setSearch = useSetSearch();
  const { r, win, hidden, region } = view;
  const t = win[1];
  const val = (p: string, at = t) => valueAt(r.S, p, at);
  const shown = r.parties.filter(p => val(p) != null)
    .sort((a, b) => +(a === 'Sonstige') - +(b === 'Sonstige') || val(b)! - val(a)!);
  const toggle = (p: string) => {
    const h = new Set(hidden);
    if (h.has(p)) h.delete(p); else h.add(p);
    setSearch(prev => ({ ...prev, ausgeblendet: partiesToParam(h) }));
  };
  return (
    <section className="tiles" id="tiles" aria-label="Aktueller Durchschnitt">
      {shown.map(p => {
        const v = val(p)!, v30 = val(p, t - 30 * DAY), v365 = val(p, t - 365 * DAY);
        const off = hidden.has(p);
        const pts = r.S.grid.map((g, i) => [g, r.S.v[p][i]] as const).filter((d): d is [number, number] => d[0] >= t - 365 * DAY && d[0] <= t && d[1] != null);
        let path: string | null = null;
        if (pts.length > 1) {
          const xs = d3.scaleLinear([t - 365 * DAY, t], [0, 120]);
          const [lo, hi] = d3.extent(pts, d => d[1]) as [number, number];
          const ys = d3.scaleLinear(lo === hi ? [lo - 1, hi + 1] : [lo, hi], [24, 2]);
          path = d3.line<[number, number]>(d => xs(d[0]), d => ys(d[1]))(pts);
        }
        return (
          <button key={p} className={'tile' + (off ? ' off' : '')} type="button" style={{ '--c': pvar(p) } as React.CSSProperties}
            aria-pressed={!off} title={off ? 'Im Diagramm einblenden' : 'Im Diagramm ausblenden'} onClick={() => toggle(p)}>
            <div className="name"><span>{partyName(p, region)}</span></div>
            <div className="val">{fPct(v)}<small>%</small></div>
            <div className="delta">
              {v30 != null && <span title="Veränderung ggü. 30 Tagen vorher (Prozentpunkte)">30 T {fSigned(v - v30)}</span>}
              {v365 != null && <span title="Veränderung ggü. 1 Jahr vorher (Prozentpunkte)">1 J {fSigned(v - v365)}</span>}
            </div>
            <svg viewBox="0 0 120 26" preserveAspectRatio="none">
              {path && <path d={path} fill="none" style={{ stroke: pvar(p) }} strokeWidth={1.75} vectorEffect="non-scaling-stroke" />}
            </svg>
          </button>
        );
      })}
    </section>
  );
}
