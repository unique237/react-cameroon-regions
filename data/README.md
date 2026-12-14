# Data

The canonical datasets. Every package in this repository (npm, and later PyPI and Maven Central) is built from these files; never copy and edit them elsewhere.

| File | Contents | Schema |
| --- | --- | --- |
| `meta.json` | Data version, update date, sources and licences, record counts per file | `schema/meta.schema.json` |
| `regions.json` | The 10 regions | `schema/regions.schema.json` |
| `divisions.json` | The 58 divisions (départements), each with `regionId` | `schema/divisions.schema.json` |
| `subdivisions.json` | The 360 subdivisions (arrondissements), each with `divisionId` and `regionId` | `schema/subdivisions.schema.json` |
| `localities.json` | 17,943 towns, quarters, villages and census areas (`type`), each with `subdivisionId` | `schema/localities.schema.json` |
| `cities.json` | The 14 cities split into several subdivisions (Yaoundé I–VII, Douala I–VI, …), with `subdivisionIds` | `schema/cities.schema.json` |

Each data file is a plain JSON array, so any language can load just the file it needs. `schema/common.schema.json` holds the shared definitions (`name`, `coordinates`, `aliases`). VS Code picks up the schemas through `.vscode/settings.json`.

Check every change with:

```sh
node data/scripts/validate.mjs    # zero dependencies; also part of `npm test`
```

Localities were imported from the BUCREP 2005 census directory (a PDF, kept out of the repository in `sources/`):

```sh
python -I data/scripts/extract_bucrep_pdf.py sources/bucrep-2005/<file>.pdf 1 sources/bucrep-2005/extracted/all.json
node data/scripts/import_bucrep_localities.mjs sources/bucrep-2005/extracted/all.json   # idempotent; --dry-run to preview
```

After the import, edit `localities.json` directly (fixes and additions); re-running the import never renumbers existing entries.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the editing rules (ids are permanent, both languages required) and [SOURCES.md](SOURCES.md) for the credit line.

## Adding an independent dataset (for example `tribes.json`)

Datasets that are not part of the region › division › subdivision › locality hierarchy get their own file next to the others. They may point at administrative units, but nothing in the hierarchy points back at them.

1. Create `data/tribes.json` as an array of records. Give each record a permanent `id` and a `name: { "en", "fr" }`. To link to the map, use reference fields such as `"regionIds": ["CM001", "CM006"]`.
2. Add `data/schema/tribes.schema.json` (copy `regions.schema.json` as a starting point) and map it in `.vscode/settings.json`.
3. Register the file in `DATASETS` at the top of `data/scripts/validate.mjs`, with its id pattern and its reference fields (`refs: { regionIds: 'regions' }`). The validator refuses any `data/*.json` file that is not registered.
4. Add `"tribes": <count>` to `meta.counts`, and add the source and licence to `meta.sources` and to `SOURCES.md`.
5. Expose it in `packages/core`: emit it as its own generated module in `scripts/generate-data.mjs` (as `localities.ts` is, so it stays out of bundles that do not use it), add its type to `src/types.ts`, and add helpers and tests. `scripts/copy-data.mjs` ships every `data/*.json` file automatically.
