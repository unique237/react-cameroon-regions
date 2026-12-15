# Changelog

## 0.3.0 (all three packages; data 1.2.0)

Data
- New `languages.json`, independent of the administrative units: **595 languages** in English and French, with native names where known. Every living language of Cameroon (304 with English and French: Ewondo, Bulu, Duala, Basaa, Ghomálá', Medumba, Fe'fe', Adamawa Fulfulde, Cameroon Pidgin, …), 452 African languages (Cameroon's plus the widely spoken ones: Swahili, Hausa, Yoruba, Lingala, Wolof, Amharic, Zulu, …) and the 184 ISO 639-1 world languages.
- Ids are ISO 639-3 codes; each entry has `scopes` (`cameroon`, `africa`, `world`), `countries`, `iso6391`, `glottocode` and `aliases`.
- Sources: Glottolog (CC BY 4.0), ISO 639-3 (SIL), Unicode CLDR, Wikidata (CC0). Built by `data/scripts/build_languages.mjs`.

cameroon-regions
- `getLanguages({ lang, scope, country })`, `getLanguage(code | tag | name)`, `getLanguageLabel(language, lang, 'name' | 'native' | 'both')`, `searchLanguages(query, options)`; `Language` and `LanguageScope` types; `cameroon-regions/data/languages.json`.
- Language data is its own module (~19 kB gzipped), only bundled when a language helper is used.
- `npx cameroon-regions ewondo` also finds languages.

react-cameroon-regions
- `LanguageSelect`: searchable, alphabetical in the display language, `scope`, `country`, `display` (`name`, `native`, `both`), `preferred` (shown first), `allowCustom`; accepts ISO 639-1 values (`"fr"`) and reports ISO 639-3 codes. ~23 kB gzipped.
- `useLanguages(options)` hook.

express-cameroon-regions
- `/languages?scope=&country=&q=&limit=` and `/languages/:id` (code, tag or name), in the OpenAPI document.

## 0.2.0 (all three packages; data 1.1.0)

Data
- **17,943 localities covering all 360 subdivisions** (2,118 before, major cities only), from the BUCREP 2005 *Répertoire actualisé des villages du Cameroun*. Existing ids are unchanged.
- Localities have a `type`: `town` (`<Town> Ville`), `quarter`, `village`, or `area` (new: canton, lamidat, groupement, `<Town> Rural`). The census groupings are localities of their own.
- New `cities.json`: the 14 cities split into several subdivisions (Yaoundé, Douala, Bafoussam, Bamenda, Garoua, Maroua, Ngaoundéré, Bertoua, Ebolowa, Edéa, Kribi, Kumba, Limbé, Nkongsamba).
- Casing fixed in 74 existing names (`Ando'O` → `Ando'o`, `Campement D'Eleveurs` → `Campement d'Eleveurs`, trailing full stops). Ids unchanged.

cameroon-regions
- `getCities`, `getCity`, `getCityOf`, `City` type. `getLocalities`, `hasLocalities`, `getCascadeValue` and `formatAddress` accept a city id (`'yaounde'`).
- `npx cameroon-regions`: version, data version, counts, sources and links; `npx cameroon-regions bastos` finds ids.
- Locality data ships packed (about 10x smaller than plain objects): `LocalitySelect` with all 17,943 localities is ~100 kB gzipped; `getRegions` and `RegionSelect` still contain no locality data.
- `cameroon-regions/data/cities.json`; the raw JSON files are minified.

react-cameroon-regions
- `SubdivisionSelect includeCities`: "Yaoundé (whole city)" before Yaoundé I–VII. `LocalitySelect` accepts a city id and labels each locality with its subdivision.
- `LocalitySelect allowCustom`: people can type a place that is not listed (`onChange(null, null, text)`). `SearchableSelect` gains `allowCustom`, `customText`, `onCustom`, `customOptionLabel`.
- `CameroonCascade includeCities` and `allowCustomLocality` (`value.customLocality`); `useCascade().setCustomLocality`.

express-cameroon-regions
- `/cities`, `/cities/:id`, `/cities/:id/localities` (and in the OpenAPI document).

## cameroon-regions 0.1.0

- First release: the framework-free helpers and types, moved out of `react-cameroon-regions` so the Express, Python and Java packages can share them.
- Raw data shipped per level: `cameroon-regions/data/{meta,regions,divisions,subdivisions,localities}.json`.

## express-cameroon-regions 0.1.0

- First release: `cameroonRegions()` Express 4/5 router with `/regions`, `/divisions`, `/subdivisions`, `/localities`, `/search`, `/meta` and `/openapi.json`; `?lang=en|fr`, ETag/304, `Cache-Control`, optional CORS. `openApiDocument()` exported.

## react-cameroon-regions 0.1.0

- First release: `RegionSelect`, `DivisionSelect`, `SubdivisionSelect`, `LocalitySelect`, `CameroonCascade`, `SearchableSelect`, `CameroonRegionsProvider`.
- Hooks: `useRegions`, `useDivisions`, `useSubdivisions`, `useLocalities`, `useCascade`, `useCameroonSearch`.
- Helpers in `react-cameroon-regions/core` (re-exported from `cameroon-regions`, now a dependency). The raw JSON is available from `cameroon-regions/data/*.json`.
- Optional theme (`react-cameroon-regions/theme.css`) with light and dark modes.

## Data (unreleased)

- The dataset is split into one file per level (`data/meta.json`, `regions.json`, `divisions.json`, `subdivisions.json`, `localities.json`), each with its own JSON Schema in `data/schema/`. Content is unchanged.

## Data 1.0.0 (2026-12-11)

- 10 regions, 58 divisions, 360 subdivisions with OCHA P-codes, EN/FR names, capitals and centroids.
- 2,118 localities for the subdivisions of 20 major cities.
