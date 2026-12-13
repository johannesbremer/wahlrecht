import { drawOverview, drawTrend, trendMargin } from '../charts/trend';
import { fmtInt } from '../lib/format';
import { isoDate } from '../lib/format';
import { sourceParams, useSetSearch } from '../search';
import type { Source, View } from '../view';
import { useChart } from './useD3';

export function TrendCard({ view }: { view: View }) {
  const setSearch = useSetSearch();
  const { r, region, win, hidden, source } = view;
  const select = (s: Source) => setSearch(prev => ({
    ...prev, koalition: undefined,
    ...sourceParams(s.kind === 'poll' ? { umfrage: s.poll.id } : s.kind === 'avg' && s.t != null ? { stichtag: isoDate(s.t) } : {}),
  }));
  const trendRef = useChart((box, W) => drawTrend(box, { r, region, win, hidden, source, W }, select), [r, region, win, hidden, source]);
  const overviewRef = useChart((box, W) => {
    const margin = trendMargin(W, r.parties.filter(p => !hidden.has(p)), region);
    drawOverview(box, { r, win, margin, W }, w => setSearch(prev => ({
      ...prev,
      ...(w ? { von: isoDate(w[0]), bis: isoDate(w[1]) } : { zeitraum: 'Alle', von: undefined, bis: undefined }),
      // Durchschnitt folgt dem Zeitraumende; Einzelumfrage/Szenario bleiben
      stichtag: undefined,
    })));
  }, [r, region, win, hidden]);
  const nPolls = r.polls.filter(p => p.t >= win[0] && p.t <= win[1]).length;
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>Sonntagsfrage im Zeitverlauf</h2>
          <p className="sub" id="trend-sub">Punkte: {fmtInt(nPolls)} einzelne Umfragen · Linien: gleitender Durchschnitt (Gauß-Kernel, σ ≥ {r.sigma} Tage, bei wenigen Umfragen breiter)</p>
        </div>
        <p className="hint">Klick auf einen Punkt wählt die Umfrage, Klick auf die Fläche den Durchschnitt an diesem Tag.</p>
      </header>
      <div id="trend" className="chart" ref={trendRef} />
      <div id="overview" className="chart overview" ref={overviewRef} />
    </section>
  );
}
