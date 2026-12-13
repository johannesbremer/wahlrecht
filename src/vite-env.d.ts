/// <reference types="vite/client" />
declare const __SCRAPED_AT__: string;
// Die Umfrage-JSONs sind groß; ihren Typ nicht von TypeScript ableiten lassen.
declare module '*.json' {
  const value: unknown;
  export default value;
}
