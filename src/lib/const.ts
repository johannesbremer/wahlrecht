export const DAY = 864e5;
export const THRESHOLD = 5;

// SSW: Schleswig-Holstein · BD: Bürger in Wut / Bündnis Deutschland (Bremen) · NPD: früher in Sachsen und MV.
// Weitere Spalten der Landtagstabellen (z. B. Schill-Partei) zählen zu den Sonstigen.
export const PARTIES = ['CDU/CSU', 'AfD', 'SPD', 'GRÜNE', 'LINKE', 'BSW', 'FDP', 'FW', 'SSW', 'BD', 'PIRATEN', 'NPD', 'Sonstige'];
export const SEAT_ORDER = ['LINKE', 'BSW', 'SPD', 'SSW', 'GRÜNE', 'PIRATEN', 'FDP', 'FW', 'CDU/CSU', 'BD', 'AfD', 'NPD']; // links → rechts im Plenum
export const PARTY_VAR: Record<string, string> = {
  'CDU/CSU': '--p-union', SPD: '--p-spd', 'GRÜNE': '--p-gruene', FDP: '--p-fdp', LINKE: '--p-linke',
  AfD: '--p-afd', BSW: '--p-bsw', FW: '--p-fw', PIRATEN: '--p-piraten', SSW: '--p-ssw', BD: '--p-bd', NPD: '--p-npd', Sonstige: '--p-sonst',
};
const SHORT: Record<string, string> = { SPD: 'SPD', 'GRÜNE': 'Grüne', FDP: 'FDP', LINKE: 'Linke', AfD: 'AfD', BSW: 'BSW', FW: 'FW', PIRATEN: 'Piraten', SSW: 'SSW', BD: 'BiW/BD', NPD: 'NPD', Sonstige: 'Sonstige' };
// Kurzformen für die URL (?ausgeblendet=fdp,bsw, ?koalition=union-spd …)
export const PARTY_SLUG: Record<string, string> = {
  'CDU/CSU': 'union', AfD: 'afd', SPD: 'spd', 'GRÜNE': 'gruene', LINKE: 'linke', BSW: 'bsw', FDP: 'fdp', FW: 'fw', PIRATEN: 'piraten',
  SSW: 'ssw', BD: 'bd', NPD: 'npd', Sonstige: 'sonstige',
};
// Kommt ins Parlament? Der SSW ist als Partei der dänischen Minderheit von der 5-%-Hürde befreit.
export const passes = (p: string, v: number | null | undefined): v is number =>
  v != null && (v >= THRESHOLD || (p === 'SSW' && v > 0));
// cdu/csu als Aliasse, weil die Union in den Ländern so heißt
export const SLUG_PARTY: Record<string, string> = { ...Object.fromEntries(Object.entries(PARTY_SLUG).map(([p, s]) => [s, p])), cdu: 'CDU/CSU', csu: 'CDU/CSU' };

export interface Region { id: string; name: string; seats: number }
export const REGIONS: Region[] = [
  { id: 'bund', name: 'Bundestag', seats: 630 },
  { id: 'baden-wuerttemberg', name: 'Baden-Württemberg', seats: 120 },
  { id: 'bayern', name: 'Bayern', seats: 180 },
  { id: 'berlin', name: 'Berlin', seats: 130 },
  { id: 'brandenburg', name: 'Brandenburg', seats: 88 },
  { id: 'bremen', name: 'Bremen', seats: 87 },
  { id: 'hamburg', name: 'Hamburg', seats: 121 },
  { id: 'hessen', name: 'Hessen', seats: 110 },
  { id: 'mecklenburg-vorpommern', name: 'Mecklenburg-Vorpommern', seats: 71 },
  { id: 'niedersachsen', name: 'Niedersachsen', seats: 135 },
  { id: 'nrw', name: 'Nordrhein-Westfalen', seats: 181 },
  { id: 'rheinland-pfalz', name: 'Rheinland-Pfalz', seats: 101 },
  { id: 'saarland', name: 'Saarland', seats: 51 },
  { id: 'sachsen', name: 'Sachsen', seats: 120 },
  { id: 'sachsen-anhalt', name: 'Sachsen-Anhalt', seats: 83 },
  { id: 'schleswig-holstein', name: 'Schleswig-Holstein', seats: 69 },
  { id: 'thueringen', name: 'Thüringen', seats: 88 },
];
export const REGION: Record<string, Region> = Object.fromEntries(REGIONS.map(r => [r.id, r]));

export const BUND_INST: Record<string, string> = {
  allensbach: 'Allensbach', emnid: 'Verian (Emnid)', forsa: 'Forsa', politbarometer: 'Forsch’gr. Wahlen',
  gms: 'GMS', dimap: 'Infratest dimap', insa: 'INSA', yougov: 'YouGov', ipsos: 'Ipsos',
};
export const INST_ALIAS: Record<string, string> = {
  'Forsch’gr. Wahlen': 'Forschungsgruppe Wahlen', 'FGW Telefonfeld': 'Forschungsgruppe Wahlen',
  'Info GmbH': 'INFO GmbH', polis: 'Polis', 'Infratest Politikforschung': 'Infratest', 'TNS Infratest': 'Infratest',
  'NFO Infratest': 'Infratest', 'Infratest Burke': 'Infratest', GESS: 'GESS Phone & Field',
};

export const ELECTIONS: Record<string, [string, string][]> = {
  bund: [['2013-09-22', 'BTW 13'], ['2017-09-24', 'BTW 17'], ['2021-09-26', 'BTW 21'], ['2025-02-23', 'BTW 25']],
};

const NAMED: [string[], string][] = [
  [['CDU/CSU', 'SPD'], 'Schwarz-Rot'],
  [['CDU/CSU', 'GRÜNE'], 'Schwarz-Grün'],
  [['CDU/CSU', 'FDP'], 'Schwarz-Gelb'],
  [['CDU/CSU', 'AfD'], 'Schwarz-Blau'],
  [['CDU/CSU', 'FW'], 'Schwarz-Orange'],
  [['CDU/CSU', 'BSW'], 'Schwarz-Lila'],
  [['SPD', 'GRÜNE'], 'Rot-Grün'],
  [['SPD', 'LINKE'], 'Rot-Rot'],
  [['SPD', 'FDP'], 'Sozialliberal'],
  [['SPD', 'BSW'], 'Rot-Lila'],
  [['SPD', 'CDU/CSU', 'GRÜNE'], 'Kenia'],
  [['SPD', 'CDU/CSU', 'FDP'], 'Deutschland'],
  [['CDU/CSU', 'GRÜNE', 'FDP'], 'Jamaika'],
  [['SPD', 'GRÜNE', 'FDP'], 'Ampel'],
  [['SPD', 'GRÜNE', 'LINKE'], 'Rot-Rot-Grün'],
  [['CDU/CSU', 'SPD', 'BSW'], 'Brombeere'],
  [['CDU/CSU', 'FW', 'FDP'], 'Bürgerlich (Union/FW/FDP)'],
];
export const keyOf = (members: readonly string[]) => [...members].sort().join('|');
export const NAMED_MAP = new Map(NAMED.map(([m, n]) => [keyOf(m), n]));

export const RANGES = [['6M', 182], ['1J', 365], ['2J', 730], ['4J', 1461], ['10J', 3652], ['Alle', Infinity]] as const;
export type RangeKey = (typeof RANGES)[number][0];
export const DEFAULT_RANGE: RangeKey = '4J';

export function partyName(p: string, region: string) {
  if (p !== 'CDU/CSU') return SHORT[p] || p;
  return region === 'bund' ? 'CDU/CSU' : region === 'bayern' ? 'CSU' : 'CDU';
}
export function coalName(members: readonly string[], region: string) {
  const named = NAMED_MAP.get(keyOf(members));
  if (named) return named;
  if (members.length === 1) return `${partyName(members[0], region)} allein`;
  return members.map(p => partyName(p, region)).join(' + ');
}
