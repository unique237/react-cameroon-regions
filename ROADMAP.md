# ROADMAP.md

Guidance for developers working in this repository.

## What this project is

Open-source developer tools for Cameroon's administrative divisions, in the spirit of `react-country-state-city`:
**region (10) › division / département (58) › subdivision / arrondissement (360) › locality (town / quarter / village / area)**, plus cities split into subdivisions (Yaoundé I–VII, …), bilingual EN/FR. Also an independent language list (`data/languages.json`, ~600: every language of Cameroon, major African languages, ISO 639-1 world languages).

npm packages (v0.2 published on npm; v0.3, languages, ready in the repo):
- `cameroon-regions` (`packages/core`): framework-free helpers, types and the raw JSON. The others depend on it.
- `react-cameroon-regions` (`packages/react`): components and hooks. `react-cameroon-regions/core` re-exports `cameroon-regions`.
- `express-cameroon-regions` (`packages/express`): Express 4/5 router (REST API + OpenAPI).

Next, after the v0.3 npm release, in this order: a Python package (PyPI), a Java package (Maven Central). All of them must reuse the files in `data/`; never fork the data.

The maintainer (James, [@unique237](https://github.com/unique237) on GitHub, `mbame` on npm) owns the GitHub repository and publishes releases. Support: Mobile Money details on the demo's Support page (`demo/src/supportConfig.ts`).

## Commands

```sh
npm install              # npm workspaces: packages/*, demo
npm test                 # validate data + vitest in core, react, express
npm run typecheck        # tsc --noEmit in each package
npm run build            # core first (tsup + dist/data/*.json), then react (+ theme.css, 'use client') and express
npm run demo             # Vite dev server for demo/
npm run demo:build       # demo/dist (set BASE_PATH=/repo-name/ for GitHub Pages)
```

`packages/core/src/generated/` is produced by `packages/core/scripts/generate-data.mjs` from `data/*.json` and is gitignored. The `pre*` npm scripts of every package regenerate it, so a fresh clone just works.

Tests, typecheck and the demo resolve `cameroon-regions` to `packages/core/src` (vitest/vite aliases, tsconfig `paths`), so no build is needed while developing. Only the tsup builds use the built core (`tsconfig.build.json` clears `paths`), which is why core must be built before react and express.

Node 20.19+ (CI tests 20 and 22). Tooling versions are pinned to majors that work together: TypeScript 5.9 (not 7, tsup's d.ts build needs the JS compiler API), tsup 8, Vitest 3, Vite 7, jsdom 26, Express 5 for tests (peer range `^4.21 || ^5`). `npm audit` flags vitest 3 / tinypool / esbuild: dev-only, fixing needs Vitest 5.

## Layout

```
data/                         THE source of truth, one JSON array per file (see data/README.md)
  meta.json                   dataVersion, updated, sources, counts per file
  regions.json divisions.json subdivisions.json localities.json cities.json languages.json
  schema/*.schema.json        one JSON Schema per file + common.schema.json
  scripts/validate.mjs        integrity checks, zero dependencies; DATASETS registry; totals 10/58/360 asserted
  scripts/build_from_sources.py  one-off provenance script for v1 (do not use for edits)
  SOURCES.md                  sources, licences, required credit line
packages/core/                cameroon-regions
  src/index.ts                helpers (getRegions, search, formatAddress, …), no React
  src/types.ts                public types (Region, Division, Subdivision, Locality, CascadeValue, …)
  scripts/generate-data.mjs   data/*.json → src/generated/{admin,localities}.ts
  scripts/copy-data.mjs       data/*.json → dist/data/ (export "cameroon-regions/data/*.json")
  test/core.test.ts
packages/react/               react-cameroon-regions (imports from 'cameroon-regions' directly)
  src/core.ts                 `export * from 'cameroon-regions'` (the /core entry)
  src/i18n.ts                 all EN/FR UI strings
  src/context.tsx             CameroonRegionsProvider (default language)
  src/hooks.ts                useRegions/useDivisions/useSubdivisions/useLocalities/useCascade/useCameroonSearch
  src/components/             SearchableSelect, RegionSelect…LocalitySelect, CameroonCascade
  src/theme.css               optional theme, CSS variables, light/dark
  test/                       vitest + Testing Library (jsdom)
packages/express/             express-cameroon-regions
  src/index.ts                cameroonRegions(options) router factory
  src/openapi.ts              openApiDocument()
  test/router.test.ts         supertest; also checks router routes == OpenAPI paths
demo/                         Vite app (hash tabs: #/ demo, #/tutorial, #/support); aliases the react and core *sources*
.vscode/settings.json         maps data files to their schemas
.github/workflows/            ci.yml, deploy-demo.yml (GitHub Pages), publish-npm.yml (tags core-v / react-v / express-v)
```

## Data rules (important)

- Ids: regions/divisions/subdivisions use **OCHA COD-AB P-codes** (`CM002`, `CM002007`, `CM002007001`); localities use `<subdivisionId>-<nnn>`. A child id starts with its parent id, and code relies on that (`getAncestors`, `getCascadeValue`, `search({ within })`).
- **Ids are permanent.** Never renumber, never reuse. Renames go to `name` + old name in `aliases`.
- `name.en` and `name.fr` are both required everywhere. French keeps accents. English uses official English usage for regions/divisions (Far North, Upper Sanaga, Mbam and Inoubou, Ntem Valley, Mungo) and for anglophone units (Buea, Limbe).
- Each data file is a bare array. `meta.json` `counts` must have one entry per data file (validated).
- Independent datasets (e.g. a future `tribes.json`) get their own file, schema and `DATASETS` entry in `validate.mjs` (with `refs` for links such as `regionIds`); the validator rejects unregistered `data/*.json` files. Steps in data/README.md.
- After any data change: `npm run validate:data && npm test`. If totals change, update `validate.mjs` EXPECTED, `meta.json` counts, and the per-region test in `packages/core/test/core.test.ts`.
- Credit OCHA COD-AB (CC BY-IGO 3.0) and BUCREP RGPH 2005 anywhere the data is redistributed (READMEs, package metadata, the Express `/meta` and OpenAPI description).

## Code conventions

- Components are **unstyled by default**: only structural inline styles (positioning of the listbox). Visual styling goes in `theme.css` via `crs-*` classes and `--crs-*` variables. Keep class names stable: they are public API.
- Every UI string exists in both languages in `packages/react/src/i18n.ts`.
- Keep `packages/core` free of React and Node-only APIs (it runs in browsers and edge runtimes).
- In react/express source, import from `'cameroon-regions'`, not via `./core`: esbuild cannot follow named imports through `export *` of an external package.
- Tree-shaking: each level's data is a separate `/*#__PURE__*/ JSON.parse(...)` constant, and lookups use one map per level. Do not add helpers that touch every level unless they need to (they pull locality data into bundles). If you change core, bundle a one-function/one-component import with esbuild (set `NODE_PATH` to the root node_modules): `getRegions` ≈ 2 kB, `RegionSelect` ≈ 9 kB, neither containing locality names.
- Controlled/uncontrolled: every component accepts `value` (controlled) or `defaultValue`. `undefined` parent id means "all", `null` means "nothing selected yet" (select disabled).
- Express: responses are `{ data }` / `{ error: { status, code, message } }`; units get `label` (and `path` on single items). Unknown paths fall through to the host app. Add every new route to `openapi.ts` too (a test enforces it).
- Tests: Vitest (+ Testing Library / supertest). Add a test with every behaviour change. Run one file while iterating (`npm test -w react-cameroon-regions -- test/components.test.tsx` from the root).

## Before the first publish (TODO for James / next session)

- [x] Replace the `OWNER` placeholder with the GitHub user (`unique237`).
- [x] npm names checked free on 2026-12-13: `cameroon-regions`, `react-cameroon-regions`, `express-cameroon-regions`. npm account: `mbame`.
- [ ] Enable GitHub Pages: repository Settings > Pages > Source: **GitHub Actions**. The `deploy-demo.yml` workflow then publishes `https://<owner>.github.io/<repo>/`.
- [ ] First `npm publish` of each package manually, core first, then set up trusted publishing for `publish-npm.yml` per package.

## Roadmap

1. ~~Shared core package~~ done (`packages/core`, `cameroon-regions`).
2. ~~Express~~ done (`packages/express`). Possible follow-ups: `Accept-Language` fallback for `lang`, slug lookup for divisions/subdivisions, a small standalone server/Docker image.
3. **Python** (`packages/python`, PyPI `cameroon-regions`): pure-Python API mirroring core (`get_regions(lang)`, `get_divisions(region_id)`, `search(...)`, `get_languages(scope=...)`), dataclasses, `data/*.json` bundled as package data, pytest, optional Django/FastAPI helpers later. Build with hatchling.
4. **Java** (`packages/java`, Maven Central `io.github.<owner>:cameroon-regions`): Java 17, records for the model, Jackson-free JSON loading (or Jackson as an optional dependency), JUnit 5. Spring Boot starter later.
5. Each non-npm package: a copy/sync step for `data/*.json` that CI verifies (fail if a copy differs), its own tag prefix and publish workflow.

## Data backlog

- African languages (e.g. Fulfulde, Ewondo, Duala, Bassa, Ghomálá', Cameroonian Pidgin) for names and UI strings, next to EN/FR. Needs a decision on the `name` shape (`name: { en, fr, ff?, … }` with fallback to `en`) and native-speaker review.

- Tribes / ethnic groups as an independent dataset (`data/tribes.json`), see data/README.md. Needs a citable source and licence.
- ~~More localities~~ done in 0.2: 17,943 localities for all 360 subdivisions from the BUCREP 2005 PDF (`extract_bucrep_pdf.py` + `import_bucrep_localities.mjs`, idempotent, keeps ids). Shipped packed (see `generate-data.mjs`), ~100 kB gzipped in LocalitySelect. The 2005 population per locality is in the extraction output and could become a field.
- ~~Languages~~ done in 0.3: `languages.json` (595, ISO 639-3 ids, `scopes` cameroon/africa/world) from Glottolog + ISO 639-3 + CLDR + Wikidata (`build_languages.mjs`, idempotent, sources in gitignored `sources/languages/`). Follow-ups: native names for more Cameroonian languages, speaker review of French names, link languages to regions (Glottolog coordinates), a multi-select (`LanguageSelect multiple`).
- Locality coordinates are not set yet (`type` is: town / quarter / village / area).
- Review the BUCREP locality spellings with local contributors (they are converted from UPPER CASE census lists).
- Watch for administrative changes (new arrondissements by decree) and update with a source.

## Component backlog

- Virtualize long option lists (all 360 subdivisions or a full village list).
- ~~`allowCustom` on LocalitySelect~~ done in 0.2 (`onChange(null, null, text)`, cascade `customLocality`). ~~Cities~~ done (`cities.json`, `includeCities`).
- Async/lazy locality loading (`import()` of the locality chunk on first open).
- Grouped options (e.g. subdivisions grouped by division when `divisionId` is undefined).
- React Native variant (out of scope for now).
