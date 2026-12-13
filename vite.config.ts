import { statSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Zeitpunkt des letzten Scrapes: update.nu schreibt wahlrecht.json bei jedem Lauf neu.
const scraped = statSync(new URL('./wahlrecht.json', import.meta.url)).mtime.toISOString();

export default defineConfig({
  // GitHub Pages liefert die Seite unter /wahlrecht/ aus
  base: '/wahlrecht/',
  plugins: [react()],
  define: { __SCRAPED_AT__: JSON.stringify(scraped) },
  json: { stringify: true },
  build: {
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        // Umfragedaten ändern sich täglich, der Code selten: getrennte Dateien → besseres Caching
        manualChunks: id => (/[\\/](wahlrecht|laender)\.json$/.test(id) ? 'umfragen' : id.includes('node_modules') ? 'vendor' : undefined),
      },
    },
  },
});
