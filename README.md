# Umfragen & Koalitionen

Scraper für die Sonntagsfrage-Tabellen von [wahlrecht.de](https://www.wahlrecht.de/umfragen/) (Bund + alle 16 Länder) und eine interaktive Visualisierung.

**Live:** https://johannesbremer.github.io/wahlrecht/

## Automatische Aktualisierung

Der Workflow [`.github/workflows/update.yml`](.github/workflows/update.yml) läuft täglich um 04:17 UTC (und bei jedem Push auf `main`). Er scrapt wahlrecht.de mit `nu update.nu`, committet neue Umfragedaten zurück nach `main`, baut die Seite (`pnpm build`) und veröffentlicht `dist/` auf GitHub Pages. Manuell starten: *Actions → Umfragen aktualisieren & veröffentlichen → Run workflow*.

## Lokal entwickeln

```sh
nu update.nu   # Bund + Länder parallel scrapen → wahlrecht.json, laender.json
pnpm install
pnpm dev       # http://localhost:5173/wahlrecht/
pnpm build     # Typprüfung + statischer Build nach dist/
```

`update.nu` führt alte und neue Daten zusammen. wahlrecht.de verschiebt ältere Umfragen gelegentlich auf Archivseiten (INSA vor 2025). Für jedes Institut bzw. Bundesland bleiben deshalb die gespeicherten Zeilen erhalten, die älter sind als die früheste neu gescrapte Zeile.

## Adressen

Die Seite ist eine React-App mit [TanStack Router](https://tanstack.com/router). Das Parlament ist der Pfad, alles andere steht in den Suchparametern. So lässt sich jede Ansicht als Link teilen, und Zurück/Vor im Browser funktioniert.

| Teil | Beispiel | Bedeutung |
|---|---|---|
| Pfad | `/`, `/bayern`, `/nrw`, `/thueringen` | Bundestag bzw. Landtag |
| `zeitraum` | `1J`, `10J`, `Alle` | Zeitraum-Voreinstellung (Standard `4J`) |
| `von`, `bis` | `2021-01-01` | frei gewählter Zeitraum (Brush in der Übersicht) |
| `ohne` | `insa,forsa` | ausgeschlossene Institute |
| `ausgeblendet` | `fdp,sonstige` | im Trend ausgeblendete Parteien (fehlt: Sonstige + unter 5 %; leer: keine) |
| `stichtag` | `2024-06-01` | Koalitionen für den Durchschnitt an diesem Tag … |
| `umfrage` | `2026-12-08-insa` | … für eine einzelne Umfrage … |
| `szenario` | `union:30,spd:20,gruene:12` | … oder für eigene Werte |
| `koalition` | `union-spd` | hervorgehobene Koalition |
| `verlauf` | `union-spd,union-gruene` | Koalitionen im Zeitverlauf |

Beispiel: [`/sachsen?zeitraum=Alle&koalition=cdu-afd`](https://johannesbremer.github.io/wahlrecht/sachsen?zeitraum=Alle&koalition=cdu-afd)

GitHub Pages kennt keine SPA-Umleitungen. `scripts/postbuild.mjs` legt deshalb für jedes Land eine Kopie von `index.html` an (`dist/bayern.html` …, Pages liefert sie unter `/bayern` aus) und eine `404.html` für alles andere.

## Dateien

| Datei | Zweck |
|---|---|
| `script.nu` | Bundestagsumfragen → `wahlrecht.json` (braucht das `query`-Plugin; `update.nu` lädt automatisch das zur nu-Version passende) |
| `script2.nu` | Landtagsumfragen → `laender.json` |
| `update.nu` | beide Scraper parallel, Archiv-Merge |
| `src/router.tsx`, `src/search.ts` | Routen und Suchparameter |
| `src/view.ts` | leitet aus Route + Suchparametern den Ansichtszustand ab |
| `src/lib/` | Daten, Glättung, Sitzberechnung, Koalitionen |
| `src/charts/` | D3-Diagramme (Trend, Übersicht, Halbkreis, Koalitionsverlauf) |
| `src/components/` | React-Komponenten |
| `.github/workflows/update.yml` | tägliches Update + Deployment auf GitHub Pages |

## Was die Seite zeigt

- **Trend**: jede Umfrage als Punkt, gleitender Durchschnitt (Gauß-Kernel) als Linie, mit Zeitraum-Brush über die gesamte Historie
- **Mögliche Koalitionen** für den Durchschnitt, für *jede einzelne Umfrage* (Punkt oder Tabellenzeile anklicken) oder für frei eingegebene Werte: Sitzverteilung als Halbkreis (Sainte-Laguë, 5-%-Hürde – der SSW ist befreit –, Regelgröße), alle Mehrheiten bis vier Parteien, in denen jede Partei gebraucht wird (nach Zahl der Partner gruppiert) und knapp verfehlte Mehrheiten
- **Tabelle aller Umfragen**; ein Klick auf eine Zeile rechnet ihre Koalitionen durch
- **Koalitionsmehrheiten im Zeitverlauf**: Linien plus ein „Mehrheitskalender“, wann welche Koalition rechnerisch möglich war
- **Hauseffekte**: mittlere Abweichung jedes Instituts vom Gesamtdurchschnitt

Zeilen, deren Parteiwerte zusammen unter 88 % oder über 105 % ergeben, werden als Parserfehler ausgeblendet. Die Fußzeile der Seite nennt ihre Anzahl.
