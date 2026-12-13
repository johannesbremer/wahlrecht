import * as d3 from 'd3';
import { partyName } from '../lib/const';
import { css, pvar, usePaintKey } from '../lib/dom';
import { fSigned, fmtInt } from '../lib/format';
import { valueAt } from '../lib/model';
import type { View } from '../view';

type CSS = React.CSSProperties & Record<`--${string}`, string>;

export function HouseCard({ view }: { view: View }) {
  usePaintKey(); // Heatmap-Farben kommen aus CSS-Variablen
  const { r, region, win } = view;
  const polls = r.all.filter(p => p.t >= win[0] && p.t <= win[1]);
  const parties = r.parties.filter(p => p !== 'Sonstige' && polls.some(x => x.v[p] != null));
  const minN = region === 'bund' ? 5 : 3;
  const groups = d3.groups(polls, p => p.inst).filter(([, ps]) => ps.length >= minN).sort((a, b) => b[1].length - a[1].length);
  const scale = d3.scaleLinear<string>([-4, 0, 4], [css('--d-neg'), css('--d-mid'), css('--d-pos')]).interpolate(d3.interpolateLab).clamp(true);
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>Institute im Vergleich</h2>
          <p className="sub" id="house-sub">Mittlere Abweichung jedes Instituts vom Durchschnitt aller Institute, in Prozentpunkten (Zeitraum oben; Institute mit mindestens {minN} Umfragen). Rot: Partei wird höher gemessen, Blau: niedriger.</p>
        </div>
      </header>
      <div id="house" className="table-wrap">
        {!groups.length ? <p className="empty">Zu wenige Umfragen im Zeitraum.</p> : (
          <table className="house">
            <thead>
              <tr><th className="l">Institut</th><th>Umfragen</th>
                {parties.map(p => <th key={p} style={{ textAlign: 'center' }}><span className="k" style={{ '--c': pvar(p) } as CSS} />{partyName(p, region)}</th>)}</tr>
            </thead>
            <tbody>
              {groups.map(([inst, ps]) => (
                <tr key={inst}>
                  <td className="l">{inst}</td><td className="dim">{fmtInt(ps.length)}</td>
                  {parties.map(p => {
                    const res = ps.filter(x => x.v[p] != null).map(x => x.v[p] - (valueAt(r.base, p, x.t) ?? NaN)).filter(Number.isFinite);
                    if (res.length < Math.min(3, minN)) return <td key={p} className="cell na">–</td>;
                    const mres = d3.mean(res)!;
                    const bg = scale(mres);
                    return <td key={p} className="cell" style={{ background: bg, color: d3.lab(bg).l > 60 ? '#191919' : '#f5f5f5' }}
                      title={`${inst}: ${partyName(p, region)} ${fSigned(mres)} Pp. (n = ${res.length})`}>{fSigned(mres)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
