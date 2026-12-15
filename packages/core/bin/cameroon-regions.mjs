#!/usr/bin/env node
// npx cameroon-regions            version, data, sources and links
// npx cameroon-regions <query>    find ids: npx cameroon-regions bastos, npx cameroon-regions ewondo
// npx cameroon-regions --json     the same information as JSON
import { createRequire } from 'node:module';
import { formatAddress, getCities, getLanguageLabel, meta, search, searchLanguages } from '../dist/index.js';

const { version } = createRequire(import.meta.url)('../package.json');
const DEMO = 'https://unique237.github.io/react-cameroon-regions/';
const args = process.argv.slice(2);
const lang = args.includes('--fr') ? 'fr' : 'en';
const query = args.filter((a) => !a.startsWith('--')).join(' ');

if (args.includes('--json')) {
  console.log(JSON.stringify({ version, ...meta, cities: getCities().length, demo: DEMO }, null, 2));
} else if (query) {
  const results = search(query, { lang, limit: 15 });
  const languages = searchLanguages(query, { lang, limit: 5 });
  if (!results.length && !languages.length) console.log(`No match for "${query}".`);
  for (const r of results) console.log(`${r.id.padEnd(16)} ${r.level.padEnd(12)} ${formatAddress(r.id, lang)}`);
  for (const l of languages) console.log(`${l.id.padEnd(16)} ${'language'.padEnd(12)} ${getLanguageLabel(l, lang, 'both')}`);
} else {
  const c = meta.counts;
  const n = (x) => x.toLocaleString('en');
  console.log(`cameroon-regions v${version} (data v${meta.dataVersion}, ${meta.updated})
${n(c.regions)} regions, ${n(c.divisions)} divisions, ${n(c.subdivisions)} subdivisions, ${n(c.cities ?? 0)} cities, ${n(c.localities)} localities,
${n(c.languages ?? 0)} languages (every language of Cameroon, major African and world languages), in English and French

Demo and tutorial: ${DEMO}
Docs:              https://github.com/unique237/react-cameroon-regions#readme
Support the project: ${DEMO}#/support

Data sources (keep this credit when you redistribute the data):
${meta.sources.map((s) => `  - ${s.name} (${s.license})\n    ${s.url}`).join('\n')}

Find an id: npx cameroon-regions bastos   or   npx cameroon-regions ewondo   (add --fr for French names)`);
}
