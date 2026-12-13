import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_RANGE, RANGES, REGION, REGIONS } from '../lib/const';
import { repaint } from '../lib/dom';
import { fmtDateLong, fmtInt } from '../lib/format';
import { useSetSearch } from '../search';
import type { View } from '../view';

export function Masthead({ view }: { view: View }) {
  const navigate = useNavigate();
  const { r, region } = view;
  const last = r.all.length ? fmtDateLong(r.all[r.all.length - 1].t) : '–';
  const toggleTheme = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('wahl-theme', root.dataset.theme); } catch { /* egal */ }
    repaint();
  };
  // Parlament wechseln: Zeitraum-Voreinstellung behalten, alles Regionsspezifische zurücksetzen
  const setRegion = (id: string) => navigate({
    to: id === 'bund' ? '/' : '/$region', params: { region: id },
    search: prev => ({ zeitraum: prev.zeitraum }),
  });
  return (
    <header className="masthead">
      <div className="brand">
        <p className="eyebrow">Sonntagsfrage · wahlrecht.de</p>
        <h1>Umfragen <em>&amp;</em> Koalitionen</h1>
        <p className="stand">{REGION[region].name} · {fmtInt(r.all.length)} Umfragen · neueste vom {last}</p>
      </div>
      <div className="mast-controls">
        <label className="select">
          <span className="sr">Parlament</span>
          <select id="region" value={region} onChange={e => setRegion(e.target.value)}>
            <option value="bund">Bundestag</option>
            <optgroup label="Landtage">
              {REGIONS.slice(1).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </optgroup>
          </select>
        </label>
        <button className="icon-btn" id="theme" type="button" title="Farbschema wechseln" aria-label="Farbschema wechseln" onClick={toggleTheme}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 0 18V3z" /><circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
      </div>
    </header>
  );
}

export function Filters({ view }: { view: View }) {
  const setSearch = useSetSearch();
  const { r, range, excluded } = view;
  const [open, setOpen] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!details.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  // Institutsfilter ändert die Datengrundlage: Stichtag/Umfrage zurücksetzen, eigenes Szenario behalten
  const setExcluded = (names: string[]) => setSearch(prev => ({
    ...prev, stichtag: undefined, umfrage: undefined,
    ohne: names.length && names.length < r.insts.length ? r.insts.filter(i => names.includes(i.name)).map(i => i.slug).join(',') : undefined,
  }), { replace: true });
  const active = r.insts.length - excluded.size;

  return (
    <nav className="filters" aria-label="Filter">
      <div className="seg" id="ranges" role="group" aria-label="Zeitraum">
        {RANGES.map(([k]) => (
          <button key={k} type="button" aria-pressed={range === k}
            onClick={() => setSearch(prev => ({ ...prev, zeitraum: k === DEFAULT_RANGE ? undefined : k, von: undefined, bis: undefined, stichtag: undefined, umfrage: undefined, szenario: undefined }))}>
            {k}
          </button>
        ))}
        {range === 'custom' && <button type="button" className="custom" aria-pressed="true">Auswahl</button>}
      </div>
      <details className="inst-filter" id="inst-filter" ref={details} open={open}
        onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary><span id="inst-summary">{excluded.size ? `${active} von ${r.insts.length} Instituten` : `Alle ${r.insts.length} Institute`}</span></summary>
        <div className="inst-pop" id="inst-list">
          <div className="row-actions">
            <button className="btn tiny" type="button" onClick={() => setExcluded([])}>Alle</button>
            <button className="btn tiny" type="button" onClick={() => setExcluded(r.insts.slice(1).map(i => i.name))}>Keine</button>
          </div>
          {r.insts.map(i => (
            <label key={i.slug}>
              <input type="checkbox" checked={!excluded.has(i.name)}
                onChange={e => setExcluded(e.target.checked ? [...excluded].filter(x => x !== i.name) : [...excluded, i.name])} />
              <span>{i.name}</span><span className="n">{fmtInt(i.n)}</span>
            </label>
          ))}
        </div>
      </details>
    </nav>
  );
}
