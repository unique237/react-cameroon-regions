# react-cameroon-regions

Cascading, searchable, bilingual (English / French) selects for Cameroon's administrative divisions:
**region › division (département) › subdivision (arrondissement) › locality (town, quarter, village)**.

- All **10 regions, 58 divisions and 360 subdivisions**, with official OCHA P-codes, ISO 3166-2 codes for regions, capitals and coordinates.
- **17,943 localities** (towns, quarters, villages and census areas) covering **all 360 subdivisions**, from the 2005 census.
- **Cities split into subdivisions** (Yaoundé I–VII, Douala I–VI, …): offer "Yaoundé (whole city)" and list the quarters of the whole city, for people who do not know their arrondissement.
- **Places not in the list**: `allowCustom` lets people type their own quarter or village.
- Components, hooks and plain helpers. Accent-insensitive search that also knows former names and other spellings.
- Unstyled by default, with an optional theme driven by CSS variables (light and dark).
- Accessible combobox (WAI-ARIA), keyboard support, or native `<select>` with one prop.
- Tree-shakable ESM + CJS, TypeScript types, React 17 to 19, works with Next.js App Router.

**[Live demo](https://unique237.github.io/react-cameroon-regions/)**

## Install

```sh
npm install react-cameroon-regions
# or: pnpm add react-cameroon-regions / yarn add react-cameroon-regions
```

## Quick start

```tsx
import { useState } from 'react';
import { CameroonCascade, type CascadeValue } from 'react-cameroon-regions';
import 'react-cameroon-regions/theme.css'; // optional

export function AddressForm() {
  const [value, setValue] = useState<Partial<CascadeValue>>({});
  return <CameroonCascade lang="fr" value={value} onChange={setValue} />;
}
// value → { regionId: "CM002", divisionId: "CM002007", subdivisionId: "CM002007001", localityId: "CM002007001-001" }
```

Or build your own layout with the individual selects:

```tsx
import { RegionSelect, DivisionSelect, SubdivisionSelect, LocalitySelect } from 'react-cameroon-regions';

const [region, setRegion] = useState<string | null>(null);
const [division, setDivision] = useState<string | null>(null);
const [subdivision, setSubdivision] = useState<string | null>(null);
const [locality, setLocality] = useState<string | null>(null);

<RegionSelect value={region} onChange={(id) => { setRegion(id); setDivision(null); setSubdivision(null); setLocality(null); }} />
<DivisionSelect regionId={region} value={division} onChange={(id) => { setDivision(id); setSubdivision(null); setLocality(null); }} />
<SubdivisionSelect divisionId={division} value={subdivision} onChange={(id) => { setSubdivision(id); setLocality(null); }} />
<LocalitySelect subdivisionId={subdivision} value={locality} onChange={setLocality} />
```

## Components

### Common props (all four selects)

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `value` | `string \| null` | | Controlled selected id. |
| `defaultValue` | `string \| null` | `null` | Initial id when uncontrolled. |
| `onChange` | `(id, item) => void` | | `item` is the full record (or `null` when cleared). |
| `lang` | `'en' \| 'fr'` | provider, then `'en'` | Labels, placeholders and sort order. |
| `searchable` | `boolean` | `true` | `false` renders a native `<select>`. |
| `clearable` | `boolean` | `true` | Show a clear (×) button. |
| `filter` | `(item) => boolean` | | Keep only some options. |
| `getOptionLabel` | `(item, lang) => string` | | Custom label. |
| `placeholder`, `noResultsText` | `string` | localized | |
| `name` | `string` | | Adds a hidden input so plain `<form>` posts carry the id. |
| `id`, `aria-label`, `aria-labelledby`, `required`, `disabled` | | | |
| `className`, `classNames`, `style` | | | See [Styling](#styling). |

### `RegionSelect`
The 10 regions.

### `DivisionSelect`
`regionId?: string | null`. `undefined` lists all 58 divisions; `null` disables the select (waiting for a region).

### `SubdivisionSelect`
`divisionId?: string | null`. `undefined` lists all 360 subdivisions; `null` disables the select.

`includeCities` also offers the 14 cities split into several subdivisions, e.g. **Yaoundé (whole city)** right before Yaoundé I … VII. Choosing one calls `onChange('yaounde', null)`: pass that id to `LocalitySelect` to list the quarters of the whole city.

### `LocalitySelect`
`subdivisionId?: string | null`, or a city id (`'yaounde'`) to list the whole city, labelled with the subdivision: *Bastos (Yaoundé I)*. Disabled until a subdivision is chosen.

Each locality has a `type`: `town` (the urban part of a commune, e.g. *Obala Ville*), `quarter` (a quarter of it), `village`, or `area` (a census grouping of villages: canton, lamidat, groupement, or *Obala Rural*).

**When a place is missing**, set `allowCustom`: if what the person types matches no locality, the list offers *Use "…"*. Choosing it calls `onChange(null, null, text)`, shows the text in the field and posts it through the hidden input (`name`). Control it with `customValue`.

```tsx
<LocalitySelect
  subdivisionId={subdivisionId}
  allowCustom
  onChange={(id, locality, custom) => setPlace(id ? { id } : custom ? { custom } : null)}
/>
```

### `CameroonCascade`

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `value` / `defaultValue` | `Partial<CascadeValue>` | | Controlled or uncontrolled. |
| `onChange` | `(value: CascadeValue, changed: Level) => void` | | Changing a level clears the levels below. |
| `depth` | `'region' \| 'division' \| 'subdivision' \| 'locality'` | `'locality'` | Deepest level shown. |
| `lang` | `'en' \| 'fr'` | provider, then `'en'` | |
| `labels`, `placeholders` | `Partial<Record<Level, …>>` | localized | |
| `names` | `Partial<Record<Level, string>>` | | Hidden input names for form posts. |
| `showLabels` | `boolean` | `true` | |
| `required`, `disabled`, `searchable` | `boolean` | | `required` never applies to the locality. |
| `includeCities` | `boolean` | `false` | Offer "Yaoundé (whole city)" etc. With a city chosen, picking a quarter sets its real subdivision (Bastos → Yaoundé I); until then `value.subdivisionId` is the city id. |
| `allowCustomLocality` | `boolean` | `false` | Let people type a locality that is not listed; returned as `value.customLocality` (with `localityId: null`). |
| `className`, `classNames`, `style` | | | |

### `SearchableSelect`
The accessible combobox used by every select, exported for your own option lists:
`<SearchableSelect options={[{ value, label, keywords? }]} value={…} onChange={…} />`.

### `LanguageSelect`
A language dropdown, independent of the cascade: about 600 languages in alphabetical order (in the display language). Every language of Cameroon (Ewondo, Bulu, Duala, Basaa, Ghomálá', Fulfulde, Cameroon Pidgin, …) plus English and French, the widely spoken African languages, and the ISO 639-1 world languages. People can type a name in English, French or the language itself (`kiswahili`), or a code.

```tsx
<LanguageSelect
  scope="cameroon"            // 'cameroon' | 'africa' | 'world' | an array of them; default: all
  display="both"              // 'name' (default) | 'native' | 'both' → "Swahili (Kiswahili)"
  preferred={['fra', 'eng']}  // shown first
  allowCustom                 // not listed? onChange(null, null, "what they typed")
  onChange={(code, language) => save(code)} // ISO 639-3: "ewo", "bum", "fra"
/>
```

| Prop | Type | |
| --- | --- | --- |
| `value` / `defaultValue` | `string \| null` | ISO 639-3 code; ISO 639-1 codes and tags (`"fr"`, `"fr-CM"`) work too. |
| `onChange` | `(code, language, custom?) => void` | Always reports the ISO 639-3 code. |
| `scope` | `LanguageScope \| LanguageScope[]` | Which lists to show. |
| `country` | `string` | Only languages spoken in this country (`"CM"`, `"NG"`). |
| `display` | `'name' \| 'native' \| 'both'` | Option labels. |
| `preferred` | `string[]` | Codes shown first, in order. |
| `filter`, `getOptionLabel`, `lang`, `allowCustom`, `customValue` | | As on the other selects. |

### `CameroonRegionsProvider`
Sets the default language for everything below it, which makes an EN/FR toggle a one-liner:

```tsx
<CameroonRegionsProvider lang={lang}>
  <CameroonCascade />
</CameroonRegionsProvider>
```

## Hooks

```ts
useRegions(lang?)                    // Region[] sorted by name
useDivisions(regionId?, lang?)       // Division[]
useSubdivisions(divisionId?, lang?)  // Subdivision[]
useLocalities(subdivisionId?, lang?) // Locality[]
useCameroonSearch(query, { levels?, lang?, limit?, within? }) // SearchResult[]
useLanguages({ scope?, country?, lang? }) // Language[] sorted by name
useCascade({ value?, defaultValue?, onChange?, lang? })
// → { value, setRegion, setDivision, setSubdivision, setLocality, setFromId, reset,
//     regions, divisions, subdivisions, localities }
```

`useCascade` is the headless version of `CameroonCascade`: use it to drive react-select, MUI Autocomplete, Headless UI, Radix or anything else.

## Helpers (no React)

Import from `react-cameroon-regions/core` on the server, in workers or in non-React code. Everything below is also exported from the main entry. These helpers come from the framework-free [`cameroon-regions`](https://github.com/unique237/react-cameroon-regions/tree/main/packages/core) package, installed automatically as a dependency, which you can also use directly in non-React projects.

```ts
import { getRegions, getDivisions, search, formatAddress } from 'react-cameroon-regions/core';

getRegions('fr');                    // 10 regions sorted by French name
getRegion('CM-LT');                  // by P-code, ISO code, slug or name ("Extrême-Nord", "far north")
getDivisions('CM005');               // divisions of Littoral
getSubdivisions('CM002007');         // Yaoundé I … VII
getSubdivisionsOfRegion('CM007');    // all subdivisions of the North-West
getLocalities('CM002007001');        // towns, quarters and villages of Yaoundé I
getLocalities('yaounde');            // … of the whole city (Yaoundé I to VII)
getCities();                         // the 14 cities split into subdivisions: Yaoundé, Douala, Bafoussam, …
getCity('douala'); getCityOf('CM002007003'); // Douala; Yaoundé
getById(id); getDivision(id); getSubdivision(id); getLocality(id);
getLevel('CM002007');                // 'division'
getAncestors('CM002007001');         // [Centre, Mfoundi]
getCascadeValue('CM002007001-001');  // { regionId, divisionId, subdivisionId, localityId }
formatAddress('CM002007001', 'fr');  // "Yaoundé I, Mfoundi, Centre"
search('ngaoundere 2', { levels: ['subdivision'], limit: 5 });
search('bastos', { within: 'CM002007' }); // only inside Mfoundi
toOptions(getRegions('fr'), 'fr');   // [{ value: 'CM001', label: 'Adamaoua' }, …]
normalize('Yaoundé-I');              // "yaounde i"
meta;                                 // { dataVersion, updated, counts, sources }
```

The raw data is also shipped as JSON, one file per level, by `cameroon-regions`: `import regions from 'cameroon-regions/data/regions.json'` (also `divisions.json`, `subdivisions.json`, `localities.json` and `meta.json`).

## Data model and ids

| Level | Example id | Example | Count |
| --- | --- | --- | --- |
| Region | `CM002` | Centre (ISO `CM-CE`) | 10 |
| Division | `CM002007` | Mfoundi | 58 |
| Subdivision | `CM002007001` | Yaoundé I | 360 |
| Locality | `CM002007001-001` | Bastos | 17,943 (every subdivision) |
| City | `yaounde` | Yaoundé (Yaoundé I–VII) | 14 |

Region, division and subdivision ids are the **OCHA COD-AB P-codes**, the codes used by humanitarian and statistical datasets, so you can join with other data. A child id always starts with its parent's id. Ids are stable: they are never renumbered or reused, so it is safe to store them in your database.

Each record has `name: { en, fr }`, a `slug`, `coordinates` (centroid, `{ lat, lng }`), and where relevant `capital`, `capitalCoordinates`, `iso` and `aliases` (former names and other spellings, used by search). English names follow official English usage: _Far North_, _Upper Sanaga_, _Mbam and Inoubou_, _Ntem Valley_, _Buea_, _Limbe_.

## Styling

The components ship **unstyled**: only the few inline styles needed for the dropdown to work. Every element has a stable class:

`crs-cascade`, `crs-field`, `crs-label`, `crs-select`, `crs-input`, `crs-toggle`, `crs-clear`, `crs-listbox`, `crs-option`, `crs-empty`, `crs-native`

and state attributes: `data-open`, `data-disabled`, `data-has-value` on `.crs-select`, `data-active` and `aria-selected` on options.

Add your own classes with `className` / `classNames={{ input: 'input input-bordered', option: '…' }}` (Tailwind and daisyUI friendly), or import the optional theme:

```ts
import 'react-cameroon-regions/theme.css';
```

and adjust it with CSS variables:

```css
.my-form {
  --crs-accent: #ce1126;
  --crs-radius: 4px;
  --crs-height: 2.75rem;
}
```

Dark mode follows `prefers-color-scheme`; force it with `data-crs-theme="dark"` (or `"light"`) on any ancestor.

## Forms

- Plain HTML forms: pass `name` (or `names` on the cascade) and the id is posted through a hidden input.
- React Hook Form: wrap with `Controller` and pass `field.value` / `field.onChange`.
- Store the deepest id only: `getCascadeValue(id)` rebuilds the full selection, and `formatAddress(id)` renders it.

## Bundle size

Data is split per level, so you only ship what you use (minified + gzip, React excluded):

| Import | Size |
| --- | --- |
| `getRegions` from `/core` | < 1 kB |
| `RegionSelect` | ~4 kB |
| `DivisionSelect` + `SubdivisionSelect` | ~17 kB |
| `CameroonCascade` (all levels, incl. localities) | ~100 kB |
| `LanguageSelect` (no locality data) | ~23 kB |

## Data sources and licence

Code: MIT. Data: derived from **OCHA COD-AB Cameroon** (Institut National de Cartographie / OCHA, CC BY-IGO 3.0) for regions, divisions, subdivisions, P-codes and centroids, and **BUCREP, 3e RGPH 2005, Répertoire actualisé des villages du Cameroun** for localities. Languages: **Glottolog** (CC BY 4.0), **ISO 639-3** (SIL International), **Unicode CLDR** and **Wikidata** (CC0). Please keep this credit when you redistribute the data. Details: [data/SOURCES.md](https://github.com/unique237/react-cameroon-regions/blob/main/data/SOURCES.md).

Found an error, or a quarter or village that is missing? See [CONTRIBUTING.md](https://github.com/unique237/react-cameroon-regions/blob/main/CONTRIBUTING.md).
