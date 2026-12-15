# Cameroon Regions

Open data and developer tools for Cameroon's administrative divisions:
**10 regions › 58 divisions (départements) › 360 subdivisions (arrondissements) › localities (towns, quarters and villages)**, in English and French.
Plus an independent **language list**: every language of Cameroon (Ewondo, Bulu, Duala, Basaa, Ghomálá', Fulfulde, …), the widely spoken African languages and the world languages, ~600 in all.

| Package | Status | Install |
| --- | --- | --- |
| [`cameroon-regions`](packages/core) (framework-free data + helpers, npm) | v0.3 | `npm install cameroon-regions` |
| [`react-cameroon-regions`](packages/react) | v0.3 | `npm install react-cameroon-regions` |
| [`express-cameroon-regions`](packages/express) (REST API router, OpenAPI) | v0.3 | `npm install express-cameroon-regions` |
| `cameroon-regions` for Python (PyPI) | planned | |
| `cameroon-regions` for Java (Maven Central) | planned | |

All packages are generated from one canonical dataset in [`data/`](data): `regions.json`, `divisions.json`, `subdivisions.json`, `localities.json`, `cities.json`, `languages.json` and `meta.json`.

**[Live demo](https://unique237.github.io/react-cameroon-regions/)**

```tsx
import { CameroonCascade, LanguageSelect } from 'react-cameroon-regions';
import 'react-cameroon-regions/theme.css';

<CameroonCascade lang="fr" onChange={(value) => console.log(value)} />;
<LanguageSelect scope="cameroon" onChange={(code) => console.log(code)} />; // "ewo", "bum", "dua", …
```

Full React documentation: [packages/react/README.md](packages/react/README.md).

## Repository layout

```
data/
  meta.json              data version, sources, counts
  regions.json, divisions.json, subdivisions.json, localities.json
                         canonical datasets (the only files to edit for data changes)
  schema/                JSON Schema for each file
  README.md              data layout, and how to add an independent dataset
  SOURCES.md             where the data comes from, and the credit to keep
  scripts/validate.mjs   integrity checks (run in CI)
packages/
  core/                  cameroon-regions: framework-free helpers + data (TypeScript, tsup)
  react/                 react-cameroon-regions (TypeScript, tsup), depends on core
  express/               express-cameroon-regions (Express 4/5 router), depends on core
demo/                    Vite demo, deployed to GitHub Pages
.github/workflows/       CI, Pages deploy, npm publish
```

## Develop

```sh
npm install
npm test            # validates the data, then runs the core, React and Express tests
npm run build       # builds packages/core/dist, then the React and Express packages
npm run demo        # http://localhost:5173
```

Node 20.19+ (22 recommended, see `.nvmrc`).

## Contributing

Data corrections and new localities are the most valuable contributions: see [CONTRIBUTING.md](CONTRIBUTING.md). What is planned next: [ROADMAP.md](ROADMAP.md).

## Licence

Code: [MIT](LICENSE). Data: derived from OCHA COD-AB Cameroon (CC BY-IGO 3.0) and BUCREP RGPH 2005, see [data/SOURCES.md](data/SOURCES.md).
