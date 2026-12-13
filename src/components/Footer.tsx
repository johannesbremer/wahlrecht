import { dropped, scrapedAt } from '../lib/data';
import { fmtDateLong, fmtInt, parseIso } from '../lib/format';

export function Footer() {
  return (
    <footer className="foot" id="foot">
      <div><h4>Daten</h4><p>
        Quelle: wahlrecht.de, zuletzt abgerufen am {fmtDateLong(parseIso(scrapedAt.slice(0, 10)))}, täglich automatisch aktualisiert. {fmtInt(dropped.bund + dropped.laender)} Zeilen mit unplausibler Summe (unter 88 % oder über 105 %) sind ausgeblendet, meist Parserfehler in alten Landtagstabellen.
      </p></div>
      <div><h4>Teilen</h4><p>
        Jede Ansicht hat ihre eigene Adresse: das Parlament steht im Pfad, Zeitraum, Institute, Parteien, gewählte Umfrage, Szenario und Koalitionen in den Suchparametern. Einfach die URL kopieren.
      </p></div>
      <div><h4>Methodik</h4><p>
        Durchschnitt: Gauß-gewichteter Mittelwert über alle Institute. Sitze: Sainte-Laguë auf die Parteien ab 5 %, Regelgröße des Parlaments. Koalitionen bis vier Parteien, und nur solche, in denen jede Partei für die Mehrheit gebraucht wird.
      </p></div>
    </footer>
  );
}
