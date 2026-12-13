import * as d3 from 'd3';
import { DAY, ELECTIONS, partyName } from '../lib/const';
import type { Poll } from '../lib/data';
import { css, drawSeries, endLabelW, hideTip, pcolor, relaxLabels, setupCanvas, showTip, type Label } from '../lib/dom';
import { fPct, fmtDate, fmtDateLong, fmtInt, multiTime } from '../lib/format';
import { snapshotAt, type RegionData } from '../lib/model';
import type { Source } from '../view';

/** Ränder des Trenddiagramms – die Übersicht darunter nutzt dieselben, damit beide fluchten */
export const trendMargin = (W: number, parties: string[], region: string) => ({
  l: 30,
  r: Math.ceil(Math.min(W * 0.32, Math.max(48, endLabelW(parties.map(p => partyName(p, region))) + 16))),
});

export interface TrendProps { r: RegionData; region: string; win: [number, number]; hidden: Set<string>; source: Source; W: number }

export function drawTrend(box: HTMLElement, { r, region, win, hidden, source, W }: TrendProps, onSelect: (s: Source) => void) {
  box.replaceChildren();
  const narrow = W < 640;
  const H = narrow ? 320 : 440;
  const [t0, t1] = win;
  const parties = r.parties.filter(p => !hidden.has(p));
  const m = { t: 22, b: 26, ...trendMargin(W, parties, region) };
  const polls = r.polls.filter(p => p.t >= t0 && p.t <= t1);

  let ymax = 10;
  for (const p of polls) for (const k of parties) if (p.v[k] != null) ymax = Math.max(ymax, p.v[k]);
  const x = d3.scaleUtc([t0, t1], [m.l, W - m.r]);
  const y = d3.scaleLinear([0, Math.ceil((ymax + 1) / 5) * 5], [H - m.b, m.t]);

  // Punkte auf Canvas (performant bei >20.000 Markierungen)
  const ctx = setupCanvas(box, W, H);
  const dotR = polls.length > 600 ? 1.9 : polls.length > 150 ? 2.6 : 3.4;
  ctx.globalAlpha = polls.length > 600 ? 0.32 : 0.5;
  const pts: [number, number, Poll, string][] = [];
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
  const el_ = (ELECTIONS[region] || []).map(([d, l]) => [Date.parse(d + 'T00:00:00Z'), l] as const).filter(d => d[0] >= t0 && d[0] <= t1);
  const eg = svg.append('g').attr('class', 'elect').selectAll('g').data(el_).join('g').attr('transform', d => `translate(${x(d[0])},0)`);
  eg.append('line').attr('y1', m.t - 6).attr('y2', H - m.b);
  eg.append('text').attr('y', m.t - 10).attr('text-anchor', 'middle').text(d => d[1]);

  // Linien
  const S = r.S;
  const idx = S.grid.map((_, i) => i).filter(i => S.grid[i] >= t0 - 14 * DAY && S.grid[i] <= t1);
  const lineG = svg.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
  const labels: (Label & { p: string })[] = [];
  for (const p of parties) {
    drawSeries(lineG, idx, i => S.v[p][i], i => x(Math.max(t0, S.grid[i])), y, pcolor(p));
    const lastI = [...idx].reverse().find(i => S.v[p][i] != null);
    if (lastI != null && S.grid[lastI] >= t0 + (t1 - t0) * 0.9) {
      const v = S.v[p][lastI] as number;
      labels.push({ p, y: y(v), y0: y(v), v, x: x(S.grid[lastI]) });
    }
  }
  relaxLabels(labels, 15, m.t, H - m.b);
  const lg = svg.append('g');
  for (const L of labels) {
    lg.append('path').attr('d', `M${L.x + 3},${L.y0} L${W - m.r + 6},${L.y}`).attr('stroke', pcolor(L.p)).attr('stroke-width', 1).attr('fill', 'none').attr('opacity', .6);
    const t = lg.append('text').attr('class', 'end-label').attr('x', W - m.r + 10).attr('y', L.y).attr('dy', '0.35em');
    t.append('tspan').text(partyName(L.p, region) + ' ');
    t.append('tspan').attr('class', 'v').text(fPct(L.v));
  }

  // Auswahlmarkierung
  const selT = source.kind === 'poll' ? source.poll.t : source.kind === 'avg' && source.t != null ? source.t : null;
  if (selT != null && selT >= t0 && selT <= t1) {
    const sg = svg.append('g');
    const right = x(selT) > W - m.r - 60;
    sg.append('line').attr('class', 'sel-line').attr('x1', x(selT)).attr('x2', x(selT)).attr('y1', m.t).attr('y2', H - m.b);
    sg.append('text').attr('class', 'sel-label').attr('x', x(selT) + (right ? -4 : 4)).attr('y', m.t + 10)
      .attr('text-anchor', right ? 'end' : 'start').text(source.kind === 'poll' ? source.poll.inst : 'Ø');
    if (source.kind === 'poll') {
      for (const p of parties) if (source.poll.v[p] != null) {
        sg.append('circle').attr('cx', x(selT)).attr('cy', y(source.poll.v[p])).attr('r', 4.5)
          .attr('fill', pcolor(p)).attr('stroke', css('--surface')).attr('stroke-width', 2);
      }
    }
  }

  // Interaktion
  const delaunay = pts.length ? d3.Delaunay.from(pts, d => d[0], d => d[1]) : null;
  const cross = svg.append('line').attr('class', 'crosshair').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
  const hot = svg.append('circle').attr('r', 5.5).attr('fill', 'none').attr('stroke-width', 2).style('display', 'none').style('pointer-events', 'none');
  const nearest = (mx: number, my: number) => {
    if (!delaunay) return null;
    const d = pts[delaunay.find(mx, my)];
    return d && Math.hypot(d[0] - mx, d[1] - my) <= 10 ? d : null;
  };
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
    .attr('fill', 'transparent').style('cursor', 'crosshair')
    .on('pointermove', (evt: PointerEvent) => {
      const [mx, my] = d3.pointer(evt);
      const hit = nearest(mx, my);
      if (hit) {
        cross.style('display', 'none');
        hot.style('display', null).attr('cx', hit[0]).attr('cy', hit[1]).attr('stroke', pcolor(hit[3]));
        const pl = hit[2];
        const meta = [fmtDate(pl.t), pl.client, pl.n ? fmtInt(pl.n) + ' Befr.' : null].filter(Boolean).join(' · ');
        showTip(evt, pl.inst, meta, r.parties.filter(p => pl.v[p] != null).sort((a, b) => pl.v[b] - pl.v[a])
          .map(p => ({ color: pcolor(p), value: fPct(pl.v[p]) + ' %', label: partyName(p, region) })));
      } else {
        hot.style('display', 'none');
        const t = x.invert(mx).getTime();
        cross.style('display', null).attr('x1', mx).attr('x2', mx);
        const rows = Object.entries(snapshotAt(S, parties, t)).sort((a, b) => b[1] - a[1])
          .map(([p, v]) => ({ color: pcolor(p), value: fPct(v) + ' %', label: partyName(p, region) }));
        showTip(evt, 'Ø ' + fmtDateLong(t), 'Gleitender Durchschnitt · Klick zum Analysieren', rows);
      }
    })
    .on('pointerleave', () => { cross.style('display', 'none'); hot.style('display', 'none'); hideTip(); })
    .on('click', (evt: MouseEvent) => {
      const [mx, my] = d3.pointer(evt);
      const hit = nearest(mx, my);
      onSelect(hit ? { kind: 'poll', poll: hit[2] } : { kind: 'avg', t: x.invert(mx).getTime() });
    });
}

export interface OverviewProps { r: RegionData; win: [number, number]; margin: { l: number; r: number }; W: number }

export function drawOverview(box: HTMLElement, { r, win, margin, W }: OverviewProps, onBrush: (w: [number, number] | null) => void) {
  box.replaceChildren();
  const H = 58;
  const m = { t: 4, b: 18, ...margin };
  const [lo, hi] = r.extent;
  const x = d3.scaleUtc([lo, hi], [m.l, W - m.r]);
  let ymax = 10; for (const p of r.parties) for (const v of r.S.v[p] || []) if (v != null) ymax = Math.max(ymax, v);
  const y = d3.scaleLinear([0, ymax], [H - m.b, m.t]);
  const svg = d3.select(box).append('svg').attr('width', W).attr('height', H);
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('rx', 6).attr('fill', css('--surface-2'));
  const g = svg.append('g').attr('fill', 'none').attr('opacity', .85);
  for (const p of r.parties.filter(p => p !== 'Sonstige')) {
    const line = d3.line<number>().defined(i => r.S.v[p][i] != null).x(i => x(r.S.grid[i])).y(i => y(r.S.v[p][i] as number));
    g.append('path').attr('d', line(d3.range(r.S.grid.length))).attr('stroke', pcolor(p)).attr('stroke-width', 1.1);
  }
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(W < 640 ? 4 : 10).tickSize(0).tickPadding(6).tickFormat(multiTime)).call(g => g.select('.domain').remove());
  let moving = false;
  const brush = d3.brushX().extent([[m.l, m.t], [W - m.r, H - m.b]])
    .on('end', evt => {
      if (moving || !evt.sourceEvent) return;
      if (!evt.selection) return onBrush(null);
      const [a, b] = (evt.selection as [number, number]).map(v => x.invert(v).getTime());
      if (b - a >= 14 * DAY) onBrush([a, b]);
    });
  const bg = svg.append('g').attr('class', 'brush').call(brush);
  moving = true;
  bg.call(brush.move, [x(win[0]), x(win[1])]);
  moving = false;
}
