import { useEffect } from 'react';
import { REGION } from '../lib/const';
import type { Search } from '../search';
import { useView } from '../view';
import { CoalitionCard } from './Coalitions';
import { Filters, Masthead } from './Controls';
import { Footer } from './Footer';
import { HistoryCard } from './HistoryCard';
import { HouseCard } from './House';
import { PollTable } from './PollTable';
import { Tiles } from './Tiles';
import { TrendCard } from './Trend';

export function Dashboard({ region, search }: { region: string; search: Search }) {
  const view = useView(region, search);
  useEffect(() => {
    document.title = region === 'bund' ? 'Umfragen & Koalitionen · Bundestag' : `Umfragen & Koalitionen · ${REGION[region].name}`;
  }, [region]);
  return (
    <div className="page">
      <Masthead view={view} />
      <Filters view={view} />
      <Tiles view={view} />
      <TrendCard view={view} />
      <CoalitionCard view={view} />
      {/* Tabellenlänge gehört zur Region, nicht in die URL */}
      <PollTable key={region} view={view} />
      <HistoryCard view={view} />
      <HouseCard view={view} />
      <Footer />
    </div>
  );
}
