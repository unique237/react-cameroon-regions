# Contributing

Thank you for helping! This project is only as good as its data, and Cameroon's administrative map changes over time (new subdivisions, renamed units, new quarters). Contributions from people who know their town are the best way to keep it right.

## Ways to help

1. **Report an error**: open an issue with the "Data correction or addition" template. Include a source if you can (decree, official gazette, council website, census document, news article from an official outlet).
2. **Fix or add localities**: every subdivision has the localities of the 2005 census. Quarters created since then are missing, and many names follow the census spelling. Corrections and additions for your town are very welcome.
3. **Improve the code**: bugs, accessibility, docs, new framework packages (see [ROADMAP.md](ROADMAP.md)).

## Editing the data

The data lives in [`data/`](data), one JSON array per level: `regions.json`, `divisions.json`, `subdivisions.json`, `localities.json`, plus `meta.json` (version, sources, counts). [data/README.md](data/README.md) describes the layout. Every package is generated from these files, so never edit generated files (`packages/core/src/generated/`).

### Rules

- **Never change or reuse an existing `id`.** Apps store these ids in their databases. If a unit is renamed, change its `name` and add the old name to `aliases`. If a unit disappears, open an issue first so we can decide how to deprecate it.
- Region, division and subdivision ids are OCHA P-codes. A new subdivision gets the next free number in its division (e.g. `CM002007008` after `CM002007007`), unless OCHA has published an official P-code for it.
- Locality ids are `<subdivisionId>-<nnn>`: give a new locality the next free number in its subdivision (look for the highest existing `-nnn`). Gaps are fine; never renumber.
- `name.en` and `name.fr` are both required. For proper names that do not change between languages, use the same value. Use the official spelling with accents (`Ngaoundéré`, `Édéa`); put other spellings in `aliases` so search still finds them.
- `coordinates` are `{ "lat": 3.8667, "lng": 11.5167 }` in decimal degrees (WGS 84). Optional for localities.
- Keep the files formatted with 2-space indentation and keep entries grouped by parent.
- When you add or remove records, update the matching number in `meta.json` `counts`: the validator checks it.

### Adding a locality

```json
{
  "id": "CM010001001-052",
  "subdivisionId": "CM010001001",
  "name": { "en": "Mile 16", "fr": "Mile 16" },
  "type": "quarter",
  "aliases": ["Bolifamba"]
}
```

`type` is optional: `quarter`, `village` or `town`.

### Check your change

```sh
npm install
npm run validate:data   # ids, parents, names, coordinates, duplicates, totals
npm test                # also runs the package tests against the new data
```

If you add or remove a region, division or subdivision, update the expected totals at the top of `data/scripts/validate.mjs`, the counts in `data/meta.json`, and the per-region test in `packages/core/test/core.test.ts`. Also bump `dataVersion` and `updated` in `data/meta.json`, and add a line to CHANGELOG.md.

## Code changes

```sh
npm install
npm test            # validate data + vitest
npm run typecheck
npm run demo        # try your change in the browser
```

- Keep `packages/core` free of React: it also serves Node and the Express package.
- Keep the React components unstyled by default: visual styles belong in `packages/react/src/theme.css`.
- Every user-facing string must exist in English and French (`packages/react/src/i18n.ts`).
- Add or update tests for any behaviour change.

## Pull requests

Small, focused pull requests are easiest to review. For data changes, please mention your source in the description. By contributing you agree that your contribution is released under the MIT licence (code) and alongside the data's existing attribution (see data/SOURCES.md).
