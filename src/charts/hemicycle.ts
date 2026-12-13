import * as d3 from 'd3';
import { SEAT_ORDER, coalName, partyName } from '../lib/const';
import { css, pcolor } from '../lib/dom';
import type { Analysis } from '../lib/model';

function layout(seatMap: Record<string, number>, W: number) {
  const order = SEAT_ORDER.filter(p => seatMap[p] > 0);
  const n = d3.sum(order, p => seatMap[p]);
  const rows = Math.max(3, Math.min(14, Math.round(Math.sqrt(n / 3.6))));
  const r0 = 0.44;
  const radii = d3.range(rows).map(i => r0 + (1 - r0) * i / (rows - 1));
  const tot = d3.sum(radii);
  const counts = radii.map(rr => Math.floor(n * rr / tot));
  let rest = n - d3.sum(counts);
  for (let i = rows - 1; rest > 0; i = (i - 1 + rows) % rows) { counts[i]++; rest--; }
  const pos: { a: number; r: number; p?: string }[] = [];
  radii.forEach((rr, i) => {
    const c = counts[i];
    for (let k = 0; k < c; k++) pos.push({ a: Math.PI * (c === 1 ? 0.5 : 1 - k / (c - 1)), r: rr });
  });
  pos.sort((a, b) => b.a - a.a || a.r - b.r);
  let k = 0;
  for (const p of order) for (let s = 0; s < seatMap[p]; s++) pos[k++].p = p;
  const Rr = W / 2 - 6;
  const dot = Math.min(9, (Rr * (1 - r0) / (rows - 1 || 1)) * 0.42);
  return { pos, Rr, dot, n };
}

export function drawHemicycle(box: HTMLElement, res: Analysis, pinned: string | null, region: string, boxW: number) {
  box.replaceChildren();
  const W = Math.min(520, boxW || 480), H = W / 2 + 14;
  const hc = layout(res.seatMap, W);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', 'Sitzverteilung: ' + res.qual.map(p => `${partyName(p, region)} ${res.seatMap[p]}`).join(', '));
  const cx = W / 2, cy = W / 2 + 2;
  const pinnedC = pinned ? res.list.find(c => c.key === pinned) : undefined;
  const pinnedSet = pinnedC ? new Set(pinnedC.members) : null;
  svg.append('g').selectAll('circle').data(hc.pos.filter(d => d.p)).join('circle')
    .attr('cx', d => cx + Math.cos(d.a) * d.r * hc.Rr).attr('cy', d => cy - Math.sin(d.a) * d.r * hc.Rr)
    .attr('r', hc.dot).attr('fill', d => pcolor(d.p!))
    .attr('opacity', d => (pinnedSet && !pinnedSet.has(d.p!) ? 0.15 : 1))
    .attr('class', 'seat');
  svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', cy - hc.Rr - 6).attr('y2', cy - hc.Rr * 0.3)
    .attr('stroke', css('--majority-line')).attr('stroke-width', 1).attr('stroke-dasharray', '2 3').attr('opacity', .5);
  svg.append('text').attr('class', 'center-num').attr('x', cx).attr('y', cy - 24).attr('text-anchor', 'middle')
    .text(pinnedC ? pinnedC.seats : res.qual.length ? hc.n : '–');
  svg.append('text').attr('class', 'center-sub').attr('x', cx).attr('y', cy - 6).attr('text-anchor', 'middle')
    .text(pinnedC ? coalName(pinnedC.members, region) : `Mehrheit ab ${Math.floor(res.half) + 1}`);
}
