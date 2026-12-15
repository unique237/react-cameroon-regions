# express-cameroon-regions

A ready-made REST API for Cameroon's administrative divisions, as an Express router:
**10 regions › 58 divisions (départements) › 360 subdivisions (arrondissements) › localities (towns, quarters and villages)**, in English and French.

Includes accent-insensitive search, ETag and `Cache-Control` headers, optional CORS, and an OpenAPI 3.1 document. The data and helpers come from [`cameroon-regions`](https://github.com/unique237/react-cameroon-regions/tree/main/packages/core). It works with Express 4.21+ and 5.

```sh
npm install express-cameroon-regions express
```

```ts
import express from 'express';
import { cameroonRegions } from 'express-cameroon-regions';

const app = express();
app.use('/api/cameroon', cameroonRegions());
app.listen(3000);
```

```sh
curl "http://localhost:3000/api/cameroon/regions?lang=fr"
curl "http://localhost:3000/api/cameroon/divisions/CM002007/subdivisions"
curl "http://localhost:3000/api/cameroon/search?q=yaounde%201"
```

## Endpoints

All are `GET` and accept `?lang=en|fr` (default `en`). `lang` sets each unit's `label` and `path`, and the sort order.

| Path | Returns |
| --- | --- |
| `/regions` | The 10 regions |
| `/regions/:id` | One region. `:id` may be a P-code (`CM002`), ISO code (`CM-CE`), slug (`far-north`) or name (`Extrême-Nord`) |
| `/regions/:id/divisions` | Divisions of a region |
| `/regions/:id/subdivisions` | Every subdivision of a region |
| `/divisions` | All 58 divisions |
| `/divisions/:id` | One division (`CM002007`) |
| `/divisions/:id/subdivisions` | Subdivisions of a division |
| `/subdivisions` | All 360 subdivisions |
| `/subdivisions/:id` | One subdivision (`CM002007001`) |
| `/subdivisions/:id/localities` | Towns, quarters, villages and census areas of a subdivision (each with a `type`) |
| `/cities` | The 14 cities split into several subdivisions (Yaoundé, Douala, …) |
| `/cities/:id` | One city (`yaounde`), with its `subdivisionIds` |
| `/cities/:id/localities` | Localities of the whole city |
| `/localities/:id` | One locality (`CM002007001-001`) |
| `/search?q=&level=&limit=&within=` | Search across both languages and alternative spellings. `level`: comma-separated `region,division,subdivision,locality`; `limit`: 1–100, default 20; `within`: a region, division or subdivision id |
| `/languages?scope=&country=&q=&limit=` | Languages sorted by name: every language of Cameroon, widely spoken African languages, ISO 639-1 world languages. `scope`: comma-separated `cameroon,africa,world`; `country`: ISO 3166-1 alpha-2; `q`: search (then ranked, `limit` 1–100, default 20) |
| `/languages/:id` | One language, by ISO 639-3 code (`ewo`), ISO 639-1 code (`fr`), tag (`fr-CM`) or name (`Boulou`) |
| `/meta` | Data version, counts, sources and licences |
| `/openapi.json` | OpenAPI 3.1 description of all of the above |

Paths the router does not know fall through to your app, so your own 404 handler still applies.

### Responses

Successful responses are `{ "data": ... }`. Each unit is the record from the dataset plus `label` (its name in the requested language). Single-item endpoints also add `path`, the names of the parent units, outermost first:

```json
GET /subdivisions/CM002007001?lang=fr
{
  "data": {
    "id": "CM002007001",
    "divisionId": "CM002007",
    "regionId": "CM002",
    "slug": "yaounde-i",
    "name": { "en": "Yaoundé I", "fr": "Yaoundé I" },
    "coordinates": { "lat": 3.91498, "lng": 11.5195 },
    "aliases": ["Yaounde 1er"],
    "label": "Yaoundé I",
    "path": ["Centre", "Mfoundi"]
  }
}
```

Search results are `{ level, id, label, path, score, item }`, best match first.

Errors are `{ "error": { "status": 404, "code": "not_found", "message": "..." } }`, with status 400 (`bad_request`, for an invalid `lang`, `level`, `limit`, `within` or a missing `q`) or 404 (`not_found`).

## Options

```ts
cameroonRegions({
  defaultLang: 'fr',                     // when the request has no ?lang= (default 'en')
  cacheControl: 'public, max-age=3600',  // or false; default 'public, max-age=86400'
  cors: true,                            // '*' ; or an exact origin such as 'https://example.cm'; default false
  maxSearchLimit: 50,                    // default 100
  openapi: false,                        // do not serve /openapi.json (default true)
});
```

Every successful response has a weak `ETag`. A request with a matching `If-None-Match` header gets `304 Not Modified`, so clients and CDNs revalidate cheaply. Errors are sent with `Cache-Control: no-store`.

For CORS rules beyond a single origin, leave `cors` off and put the [`cors`](https://www.npmjs.com/package/cors) middleware in front of the router.

`openApiDocument({ serverUrl })` is also exported, if you want to merge the description into your own OpenAPI document or serve it through Swagger UI.

## Data sources and licence

Code: MIT. Data: derived from **OCHA COD-AB Cameroon** (Institut National de Cartographie / OCHA, CC BY-IGO 3.0) for regions, divisions, subdivisions, P-codes and centroids, and **BUCREP, 3e RGPH 2005, Répertoire actualisé des villages du Cameroun** for localities. Languages: **Glottolog** (CC BY 4.0), **ISO 639-3** (SIL International), **Unicode CLDR** and **Wikidata** (CC0). The `/meta` endpoint and the OpenAPI document repeat this credit; please keep it visible when you expose the API publicly. Details: [data/SOURCES.md](https://github.com/unique237/react-cameroon-regions/blob/main/data/SOURCES.md).
