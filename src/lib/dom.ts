import * as d3 from 'd3';
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PARTY_VAR } from './const';

// ---------------------------------------------------------------- Farben aus CSS
let CSS: CSSStyleDeclaration | null = null;
export const css = (name: string) => (CSS ||= getComputedStyle(document.documentElement)).getPropertyValue(name).trim();
export const pcolor = (p: string) => css(PARTY_VAR[p] || '--p-sonst');
export const coalColor = (slot: number) => css(`--c-${slot + 1}`);
/** Für React-Teile: CSS-Variable statt fertiger Farbe, folgt dem Farbschema von selbst */
export const pvar = (p: string) => `var(${PARTY_VAR[p] || '--p-sonst'})`;
export const cvar = (slot: number) => `var(--c-${slot + 1})`;

// ---------------------------------------------------------------- Neuzeichnen
// Canvas/SVG-Diagramme lesen Farben und Schriftmaße einmalig – bei Farbschema-Wechsel
// oder nachgeladenen Schriften müssen sie neu gezeichnet werden.
let paint = 0;
const subs = new Set<() => void>();
export function repaint() { paint++; CSS = null; subs.forEach(f => f()); }
export const usePaintKey = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => paint);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
document.fonts?.ready.then(repaint);

/** Breite eines Elements (folgt Größenänderungen) */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

// ---------------------------------------------------------------- Tooltip
export interface TipRow { color?: string; value: string; label: string }
const tipEl = () => document.getElementById('tip')!;
export function showTip(evt: { clientX: number; clientY: number }, head: string, meta: string | null, rows: TipRow[]) {
  const tip = tipEl();
  tip.replaceChildren();
  const div = (cls: string, text: string) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d; };
  tip.append(div('t-head', head));
  if (meta) tip.append(div('t-meta', meta));
  for (const r of rows) {
    const row = document.createElement('div'); row.className = 't-row';
    const i = document.createElement('i'); i.style.setProperty('--c', r.color || 'transparent');
    const b = document.createElement('b'); b.textContent = r.value;
    const s = document.createElement('span'); s.textContent = r.label;
    row.append(i, b, s);
    tip.append(row);
  }
  tip.hidden = false;
  const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = evt.clientX + pad, y = evt.clientY + pad;
  if (x + w > innerWidth - 8) x = evt.clientX - w - pad;
  if (y + h > innerHeight - 8) y = evt.clientY - h - pad;
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = Math.max(8, y) + 'px';
}
export const hideTip = () => { tipEl().hidden = true; };

// ---------------------------------------------------------------- Zeichenhelfer
export function setupCanvas(container: HTMLElement, W: number, H: number) {
  const dpr = window.devicePixelRatio || 1;
  const c = document.createElement('canvas');
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  Object.assign(c.style, { width: W + 'px', height: H + 'px', position: 'absolute', left: '0', top: '0' });
  container.append(c);
  const ctx = c.getContext('2d')!; ctx.scale(dpr, dpr);
  return ctx;
}
// Textbreite messen, damit Ränder zu den Beschriftungen passen statt fester Pixelwerte
const measureCtx = document.createElement('canvas').getContext('2d')!;
export function textW(str: string, weight = 600, size = 12) {
  measureCtx.font = `${weight} ${size}px Inter, ui-sans-serif, system-ui, sans-serif`;
  return measureCtx.measureText(str).width;
}
export function truncate(str: string, maxW: number, weight?: number, size?: number) {
  if (textW(str, weight, size) <= maxW) return str;
  let s = str;
  while (s.length > 1 && textW(s + '…', weight, size) > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
// Breite für "Name 00,0" am rechten Rand einer Linie
export const endLabelW = (names: string[]) => d3.max(names, n => textW(n + ' ', 600) + textW('00,0', 500)) || 0;

export type G = d3.Selection<SVGGElement, unknown, null, undefined>;
export type Svg = d3.Selection<SVGSVGElement, unknown, null, undefined>;

// Linie zeichnen: durchgehend vom ersten bis zum letzten Wert
export function drawSeries(g: G | Svg, idx: number[], val: (i: number) => number | null, xf: (i: number) => number, y: d3.ScaleLinear<number, number>, color: string) {
  const line = d3.line<number>().defined(i => val(i) != null).x(xf).y(i => y(val(i) as number)).curve(d3.curveMonotoneX);
  g.append('path').attr('d', line(idx)).attr('stroke', color).attr('stroke-width', 2.25);
}

export interface Label { y: number; y0: number; x: number; v: number }
export function relaxLabels<T extends Label>(items: T[], minGap: number, lo: number, hi: number) {
  items.sort((a, b) => a.y - b.y);
  for (let it = 0; it < 30; it++) {
    let moved = false;
    for (let i = 1; i < items.length; i++) {
      const d = items[i].y - items[i - 1].y;
      if (d < minGap) { const s = (minGap - d) / 2; items[i].y += s; items[i - 1].y -= s; moved = true; }
    }
    for (const x of items) x.y = Math.max(lo, Math.min(hi, x.y));
    if (!moved) break;
  }
  return items;
}
