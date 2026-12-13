// GitHub Pages kennt keine SPA-Rewrites. Damit /wahlrecht/bayern usw. direkt
// aufrufbar sind (Status 200 statt 404), bekommt jede Länder-Route eine Kopie von
// index.html als bayern.html – Pages liefert sie für /bayern ohne Umleitung aus.
// 404.html fängt alles andere ab; den Rest erledigt der Router.
import { copyFileSync, readFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const src = readFileSync(new URL('../src/lib/const.ts', import.meta.url), 'utf8');
const ids = [...src.matchAll(/\{ id: '([a-z-]+)', name:/g)].map(m => m[1]).filter(id => id !== 'bund');
if (ids.length !== 16) throw new Error(`Erwartet 16 Länder, gefunden ${ids.length}`);

const index = new URL('index.html', dist);
for (const id of ids) copyFileSync(index, new URL(`${id}.html`, dist));
copyFileSync(index, new URL('404.html', dist));
console.log(`✓ ${ids.length} Länder-Routen + 404.html angelegt`);
