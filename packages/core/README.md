# cameroon-regions

Cameroon's administrative divisions for JavaScript and TypeScript, with no framework dependency:
**10 regions › 58 divisions (départements) › 360 subdivisions (arrondissements) › localities (towns, quarters and villages)**, in English and French.
Also ~600 **languages**: every language of Cameroon, the widely spoken African languages and the ISO 639-1 world languages.

Works in Node, browsers, workers, edge runtimes and React Server Components. For React components, use [`react-cameroon-regions`](https://github.com/unique237/react-cameroon-regions/tree/main/packages/react), which builds on this package.

```sh
npm install cameroon-regions
```

## Usage

```ts
import { getRegions, getDivisions, getSubdivisions, search, formatAddress } from 'cameroon-regions';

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
meta;                                // { dataVersion, updated, counts, sources }
```

### Languages

Independent of the administrative units. Ids are **ISO 639-3** codes (`"ewo"` Ewondo, `"eng"` English), the standard way to store a language.

```ts
import { getLanguages, getLanguage, getLanguageLabel, searchLanguages } from 'cameroon-regions';

getLanguages();                                  // ~600, sorted by English name
getLanguages({ lang: 'fr', scope: 'cameroon' }); // Cameroon's ~300 languages + English and French, by French name
getLanguages({ scope: ['africa', 'world'] });    // scopes: 'cameroon', 'africa', 'world' (ISO 639-1)
getLanguages({ country: 'NG' });                 // spoken in Nigeria
getLanguage('ewo'); getLanguage('sw'); getLanguage('fr-CM'); getLanguage('Boulou'); // by code, tag or name
getLanguageLabel(getLanguage('sw')!, 'en', 'both'); // "Swahili (Kiswahili)"
searchLanguages('ghomala');                      // [Ghomálá'] (accents optional, aliases and codes too)
```

A `Language` is `{ id, iso6391?, name: { en, fr }, nativeName?, scopes, countries?, glottocode?, aliases? }`.

CommonJS works too: `const { getRegions } = require('cameroon-regions')`.

Types (`Region`, `Division`, `Subdivision`, `Locality`, `Level`, `Lang`, `SearchResult`, `CascadeValue`, …) are exported from the main entry.

### Raw JSON

Each level is shipped as a plain JSON array:

```ts
import regions from 'cameroon-regions/data/regions.json' with { type: 'json' };
// also divisions.json, subdivisions.json, localities.json, cities.json, languages.json and meta.json
```

## Ids

| Level | Example id | Example | Count |
| --- | --- | --- | --- |
| Region | `CM002` | Centre (ISO `CM-CE`) | 10 |
| Division | `CM002007` | Mfoundi | 58 |
| Subdivision | `CM002007001` | Yaoundé I | 360 |
| Locality | `CM002007001-001` | Bastos | 17,943 (every subdivision) |
| City | `yaounde` | Yaoundé (Yaoundé I–VII) | 14 |

Region, division and subdivision ids are the **OCHA COD-AB P-codes**. A child id always starts with its parent's id. Ids are never renumbered or reused, so they are safe to store.

## Bundle size

Each level's data is a separate module, so bundlers only include what you use: `getRegions` alone is about 1 kB gzipped, locality data is only included if you call a locality helper or `search` over localities, and language data (~19 kB gzipped) only if you call a language helper.

## Data sources and licence

Code: MIT. Data: derived from **OCHA COD-AB Cameroon** (Institut National de Cartographie / OCHA, CC BY-IGO 3.0) for regions, divisions, subdivisions, P-codes and centroids, and **BUCREP, 3e RGPH 2005, Répertoire actualisé des villages du Cameroun** for localities. Languages: **Glottolog** (CC BY 4.0), the **ISO 639-3** code tables (SIL International), **Unicode CLDR** and **Wikidata** (CC0). Please keep this credit when you redistribute the data. Details: [data/SOURCES.md](https://github.com/unique237/react-cameroon-regions/blob/main/data/SOURCES.md).
