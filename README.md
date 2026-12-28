# España, región a región

Interactive map of Spain with official statistics from the national statistics institute (INE). Hover a region to see its figure, rank and trend; click up to three to compare them. Interface in Spanish.

13 indicators (unemployment, income, GDP, housing, population…) by *comunidad autónoma*, 8 of them also by province.

## How it works

```
INE JSON API → scripts/snapshot.mjs → src/data/datos.json → static site (Vite + React)
```

- **No live calls.** INE takes seconds per table, so the data ships with the site as `datos.json`, fetched when the page opens (so whoever serves it can drop in newer data without rebuilding). A weekly GitHub Action refreshes the snapshot; if a region is missing or a total does not add up, the refresh is rejected and the previous data stays.
- **Fast hover.** Paths are projected at build time, the hovered region is drawn in its own SVG layer, and hover state lives outside React, so the map never re-renders. `npm run hover` measures it in real Chrome.
- **Comparable figures.** Every region is shown for the same period: the latest one published for at least 90 % of them. Colours split regions into six equal-sized groups.
- **Finding the tables.** The INE [MCP server](https://github.com/es-ine/mcp) was used to locate tables and filters (`scripts/catalogo.mjs`). The site does not use it.

- **Also inside [Pregunta al INE](https://huggingface.co/spaces/JavierGO123/ask-to-INE).** The same build (relative paths) is served in the Space's *Mapa* tab, which keeps `datos.json` fresh from this repo. The map links back to the questions with the chosen indicator and regions.

## Development

```bash
npm install
npm run dev
npm test           # data transformation tests
npm run data       # refresh the INE snapshot
npm run geo        # rebuild the map paths
npm run build && npm run hover
```

Behind a corporate proxy: `NODE_OPTIONS=--use-system-ca npm run data`.

To add an indicator, add its table and filters to `scripts/catalogo.mjs` and run `npm run data`.

## Data and licences

Data: [INE](https://www.ine.es). Boundaries: Instituto Geográfico Nacional (CC BY 4.0) via [es-atlas](https://github.com/martgnz/es-atlas) (MIT). Code: MIT. Independent project, not affiliated with INE.
