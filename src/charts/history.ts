import * as d3 from 'd3';
import { DAY, coalName, partyName } from '../lib/const';
import { coalColor, css, drawSeries, endLabelW, hideTip, relaxLabels, showTip, textW, truncate, type Label } from '../lib/dom';
import { fPct, fmtDateLong, multiTime } from '../lib/format';
import type { CoalitionSeries, History, Smoothed } from '../lib/model';

export interface HistoryProps { hist: History; S: Smoothed; picks: string[]; slots: Map<string, number>; win: [number, number]; region: string; W: number }

export function drawHistory(box: HTMLElement, { hist, S, picks, slots, win, region, W }: HistoryProps) {
  box.replaceChildren();
  const { byKey, inWin } = hist;
  const narrow = W < 640, H = narrow ? 280 : 340;
  const shown = picks.map(k => byKey.get(k)!).filter(Boolean);
  const name = (c: CoalitionSeries) => coalName(c.members, region);
  const needR = endLabelW(shown.map(name)) + 16;
  const endLabels = needR <= W * 0.36; // zu lang → keine Endbeschriftung, Farbschlüssel im Picker
  const m = { t: 14, r: Math.ceil(endLabels ? needR : 12), b: 26, l: 34 };
  const [t0, t1] = win;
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
  const labels: (Label & { c: CoalitionSeries; col: string })[] = [];
  for (const c of shown) {
    const col = coalColor(slots.get(c.key) ?? 0);
    drawSeries(g, inWin, i => c.share[i], i => x(S.grid[i]), y, col);
    const lastI = [...inWin].reverse().find(i => c.share[i] != null);
    // Endbeschriftung nur für Linien, die bis ans Ende des Zeitraums reichen
    if (lastI != null && S.grid[lastI] >= t0 + (t1 - t0) * 0.9) {
      const v = c.share[lastI] as number;
      labels.push({ c, col, y: y(v), y0: y(v), x: x(S.grid[lastI]), v });
    }
  }
  majLabel.raise();
  relaxLabels(labels, 15, m.t, H - m.b);
  for (const L of endLabels ? labels : []) {
    svg.append('path').attr('d', `M${L.x + 3},${L.y0} L${W - m.r + 6},${L.y}`).attr('stroke', L.col).attr('stroke-width', 1).attr('fill', 'none').attr('opacity', .6);
    const t = svg.append('text').attr('class', 'end-label').attr('x', W - m.r + 10).attr('y', L.y).attr('dy', '0.35em');
    t.append('tspan').text(name(L.c) + ' ');
    t.append('tspan').attr('class', 'v').text(fPct(L.v));
  }
  if (!shown.length) svg.append('text').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('fill', css('--text-3')).text('Oben Koalitionen auswählen');
  const cross = svg.append('line').attr('class', 'crosshair').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('pointermove', (evt: PointerEvent) => {
      const [mx] = d3.pointer(evt);
      const t = x.invert(mx).getTime();
      const i = d3.bisectLeft(S.grid, t);
      const j = i > 0 && (i >= S.grid.length || t - S.grid[i - 1] < S.grid[i] - t) ? i - 1 : Math.min(i, S.grid.length - 1);
      cross.style('display', null).attr('x1', x(S.grid[j])).attr('x2', x(S.grid[j]));
      const rows = shown.map(c => ({ c, v: c.share[j] })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1))
        .map(({ c, v }) => ({ color: coalColor(slots.get(c.key) ?? 0), value: v == null ? '–' : fPct(v) + ' %',
          label: name(c) + (c.below[j] ? ` (${c.below[j]!.map(p => partyName(p, region)).join(', ')} unter 5 %)` : '') }));
      showTip(evt, fmtDateLong(S.grid[j]), 'Anteil an Stimmen der Parteien über 5 %', rows);
    })
    .on('pointerleave', () => { cross.style('display', 'none'); hideTip(); });
}

export interface StripProps { hist: History; S: Smoothed; win: [number, number]; region: string; W: number }

export function drawStrip(box: HTMLElement, { hist, S, win, region, W }: StripProps) {
  box.replaceChildren();
  const { out, inWin } = hist;
  const rowsData = out.filter(c => c.majW > 0).slice(0, 12);
  const narrow = W < 640;
  const name = (c: CoalitionSeries) => coalName(c.members, region);
  const maxL = Math.floor(W * 0.42);
  const rowH = 22, m = { t: 4, r: narrow ? 8 : 20, b: 24, l: Math.ceil(Math.min(maxL, (d3.max(rowsData, c => textW(name(c), 500)) || 60) + 12)) };
  const H = m.t + m.b + rowsData.length * rowH;
  const [t0, t1] = win;
  const x = d3.scaleUtc([t0, t1], [m.l, W - m.r]);
  const svg = d3.select(box).append('svg').attr('width', W).attr('height', Math.max(H, 60));
  if (!rowsData.length) {
    svg.append('text').attr('x', W / 2).attr('y', 30).attr('text-anchor', 'middle').attr('fill', css('--text-3')).text('Keine Mehrheiten im Zeitraum');
  }
  const bucket = (v: number) => (v >= 60 ? 4 : v >= 55 ? 3 : v >= 52 ? 2 : 1);
  const step = S.grid.length > 1 ? S.grid[1] - S.grid[0] : 7 * DAY;
  rowsData.forEach((c, ri) => {
    const yy = m.t + ri * rowH;
    svg.append('rect').attr('x', m.l).attr('y', yy + 3).attr('width', W - m.l - m.r).attr('height', rowH - 6).attr('rx', 3).attr('fill', css('--surface-2'));
    const lab = svg.append('text').attr('class', 'strip-label').attr('x', m.l - 10).attr('y', yy + rowH / 2).attr('dy', '0.35em').attr('text-anchor', 'end');
    lab.text(truncate(name(c), m.l - 12, 500));
    lab.append('title').text(name(c));
    // Läufe zusammenfassen
    let runStart: number | null = null, runB = 0, prevI: number | null = null;
    const flush = (endI: number | null) => {
      if (runStart == null || endI == null) return;
      const xa = x(Math.max(t0, S.grid[runStart] - step / 2)), xb = x(Math.min(t1, S.grid[endI] + step / 2));
      svg.append('rect').attr('x', xa).attr('y', yy + 3).attr('width', Math.max(1, xb - xa)).attr('height', rowH - 6).attr('fill', css(`--s-${runB}`));
      runStart = null;
    };
    for (const i of inWin) {
      const b = c.needed[i] ? bucket(c.share[i] as number) : -1;
      if (runStart != null && b !== runB) flush(prevI);
      if (b >= 0 && runStart == null) { runStart = i; runB = b; }
      prevI = i;
    }
    flush(prevI);
  });
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b + 2})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSize(0).tickPadding(6).tickFormat(multiTime)).call(g => g.select('.domain').remove());
  const cross = svg.append('line').attr('class', 'crosshair').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
    .on('pointermove', (evt: PointerEvent) => {
      const [mx, my] = d3.pointer(evt);
      const c = rowsData[Math.floor((my - m.t) / rowH)]; if (!c) return hideTip();
      const i = Math.min(S.grid.length - 1, Math.max(0, d3.bisectLeft(S.grid, x.invert(mx).getTime())));
      cross.style('display', null).attr('x1', mx).attr('x2', mx);
      const v = c.share[i];
      const status = v == null ? 'Keine Daten' : c.below[i] ? `${c.below[i]!.map(p => partyName(p, region)).join(', ')} unter 5 %` : c.needed[i] ? 'Mehrheit' : v > 50 ? 'Kleinere Koalition reicht bereits' : 'Keine Mehrheit';
      showTip(evt, name(c), fmtDateLong(S.grid[i]), [{ value: v == null ? '–' : fPct(v) + ' %', label: status }]);
    })
    .on('pointerleave', () => { cross.style('display', 'none'); hideTip(); });
}
