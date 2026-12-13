# Umfragen & Koalitionen

Scraper für die Sonntagsfrage-Tabellen von [wahlrecht.de](https://www.wahlrecht.de/umfragen/) (Bund + alle 16 Länder) und eine interaktive Visualisierung.

**Live:** https://johannesbremer.github.io/wahlrecht/

## Automatische Aktualisierung

Der Workflow [`.github/workflows/update.yml`](.github/workflows/update.yml) läuft täglich um 04:17 UTC (und bei jedem Push auf `main`). Er scrapt wahlrecht.de mit `nu update.nu`, committet neue Umfragedaten zurück nach `main` und veröffentlicht `viz/` auf GitHub Pages. Manuell starten: *Actions → Umfragen aktualisieren & veröffentlichen → Run workflow*.

## Lokal aktualisieren

```sh
nu update.nu              # Bund + Länder parallel scrapen, viz/data.js neu bauen
nu update.nu --no-scrape  # nur viz/data.js aus wahlrecht.json / laender.json bauen
```

Danach `viz/index.html` im Browser öffnen. Es braucht keinen Server, nur eine Internetverbindung für D3 und die Schriften.

`update.nu` führt alte und neue Daten zusammen. wahlrecht.de verschiebt ältere Umfragen gelegentlich auf Archivseiten (INSA vor 2025). Für jedes Institut bzw. Bundesland bleiben deshalb die gespeicherten Zeilen erhalten, die älter sind als die früheste neu gescrapte Zeile.

## Dateien

| Datei | Zweck |
|---|---|
| `script.nu` | Bundestagsumfragen → `wahlrecht.json` (braucht das `query`-Plugin; `update.nu` lädt automatisch das zur nu-Version passende) |
| `script2.nu` | Landtagsumfragen → `laender.json` |
| `update.nu` | beide Scraper parallel, Archiv-Merge, schreibt `viz/data.js` |
| `viz/` | die Visualisierung (`index.html`, `style.css`, `app.js`, erzeugte `data.js`) |
| `.github/workflows/update.yml` | tägliches Update + Deployment auf GitHub Pages |

## Was die Seite zeigt

- **Trend**: jede Umfrage als Punkt, gleitender Durchschnitt (Gauß-Kernel) als Linie, mit Zeitraum-Brush über die gesamte Historie
- **Mögliche Koalitionen** für den Durchschnitt, für *jede einzelne Umfrage* (Punkt oder Tabellenzeile anklicken) oder für frei eingegebene Werte: Sitzverteilung als Halbkreis (Sainte-Laguë, 5-%-Hürde, Regelgröße), alle Mehrheiten bis vier Parteien, in denen jede Partei gebraucht wird (nach Zahl der Partner gruppiert) und knapp verfehlte Mehrheiten
- **Tabelle aller Umfragen** mit den Mehrheiten jeder Umfrage (bis drei Parteien)
- **Koalitionsmehrheiten im Zeitverlauf**: Linien plus ein „Mehrheitskalender“, wann welche Koalition rechnerisch möglich war
- **Hauseffekte**: mittlere Abweichung jedes Instituts vom Gesamtdurchschnitt

Zeilen, deren Parteiwerte zusammen unter 88 % oder über 105 % ergeben, werden als Parserfehler ausgeblendet. Die Fußzeile der Seite nennt ihre Anzahl.
