# Changelog

## cameroon-regions 0.1.0 (unreleased)

- First release: the framework-free helpers and types, moved out of `react-cameroon-regions` so the Express, Python and Java packages can share them.
- Raw data shipped per level: `cameroon-regions/data/{meta,regions,divisions,subdivisions,localities}.json`.

## express-cameroon-regions 0.1.0 (unreleased)

- First release: `cameroonRegions()` Express 4/5 router with `/regions`, `/divisions`, `/subdivisions`, `/localities`, `/search`, `/meta` and `/openapi.json`; `?lang=en|fr`, ETag/304, `Cache-Control`, optional CORS. `openApiDocument()` exported.

## react-cameroon-regions 0.1.0 (unreleased)

- First release: `RegionSelect`, `DivisionSelect`, `SubdivisionSelect`, `LocalitySelect`, `CameroonCascade`, `SearchableSelect`, `CameroonRegionsProvider`.
- Hooks: `useRegions`, `useDivisions`, `useSubdivisions`, `useLocalities`, `useCascade`, `useCameroonSearch`.
- Helpers in `react-cameroon-regions/core` (re-exported from `cameroon-regions`, now a dependency). The raw JSON is available from `cameroon-regions/data/*.json`.
- Optional theme (`react-cameroon-regions/theme.css`) with light and dark modes.

## Data (unreleased)

- The dataset is split into one file per level (`data/meta.json`, `regions.json`, `divisions.json`, `subdivisions.json`, `localities.json`), each with its own JSON Schema in `data/schema/`. Content is unchanged.

## Data 1.0.0 (2026-12-11)

- 10 regions, 58 divisions, 360 subdivisions with OCHA P-codes, EN/FR names, capitals and centroids.
- 2,118 localities for the subdivisions of 20 major cities.
