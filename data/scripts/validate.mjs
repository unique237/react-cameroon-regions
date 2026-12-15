#!/usr/bin/env node
// Validates the datasets in data/. Zero dependencies: `node data/scripts/validate.mjs [dataDir]`.
// Exits with code 1 and prints every problem found.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2] ?? join(here, '..');

// ---------------------------------------------------------------------------
// Registry. Every data/<name>.json (except meta.json) must be listed here.
//
// - id:   pattern every record id must match (ids are permanent, see CONTRIBUTING.md).
// - refs: fields that point at records of another dataset. A field may hold one id or an array of ids.
// - slug: whether records have a unique kebab-case slug.
//
// The administrative hierarchy (region > division > subdivision > locality) is
// checked in more depth below. Independent datasets, such as a future tribes.json,
// only need an entry here, e.g.:
//   tribes: { id: /^[a-z0-9]+(-[a-z0-9]+)*$/, slug: false, refs: { regionIds: 'regions' } },
const DATASETS = {
  regions: { id: /^CM\d{3}$/, slug: true, refs: {} },
  divisions: { id: /^CM\d{6}$/, slug: true, refs: { regionId: 'regions' } },
  subdivisions: { id: /^CM\d{9}$/, slug: true, refs: { divisionId: 'divisions', regionId: 'regions' } },
  localities: { id: /^CM\d{9}-\d{3,}$/, slug: false, refs: { subdivisionId: 'subdivisions' } },
  cities: {
    id: /^[a-z0-9]+(-[a-z0-9]+)*$/,
    slug: false,
    refs: { regionId: 'regions', divisionId: 'divisions', subdivisionIds: 'subdivisions' },
  },
  // Independent of the hierarchy. Ids are ISO 639-3 codes.
  languages: { id: /^[a-z]{3}$/, slug: false, refs: {} },
};

// Expected official totals (update when the State creates or merges units).
const EXPECTED = { regions: 10, divisions: 58, subdivisions: 360 };
// Generous bounding box around Cameroon.
const BBOX = { minLat: 1.6, maxLat: 13.1, minLng: 8.3, maxLng: 16.3 };

const errors = [];
const err = (m) => errors.push(m);

// ---------------------------------------------------------------------------
// Load

function load(name) {
  const file = join(dir, name + '.json');
  if (!existsSync(file)) {
    err(`${name}.json is missing`);
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    err(`${name}.json is not valid JSON: ${e.message}`);
    return undefined;
  }
}

const meta = load('meta');
const data = {};
for (const name of Object.keys(DATASETS)) {
  const value = load(name);
  if (value !== undefined && !Array.isArray(value)) err(`${name}.json must be a JSON array`);
  else if (value !== undefined) data[name] = value;
}
for (const f of readdirSync(dir)) {
  const name = f.replace(/\.json$/, '');
  if (f.endsWith('.json') && name !== 'meta' && !(name in DATASETS))
    err(`${f} is not registered in DATASETS (data/scripts/validate.mjs)`);
}
if (errors.length) finish();

// ---------------------------------------------------------------------------
// meta.json

if (!meta || typeof meta !== 'object') err('meta.json must be an object');
else {
  for (const key of ['dataVersion', 'updated', 'counts', 'sources']) if (meta[key] === undefined) err(`meta.json: missing ${key}`);
  if (meta.dataVersion !== undefined && !/^\d+\.\d+\.\d+$/.test(meta.dataVersion)) err('meta.json: dataVersion must be x.y.z');
  for (const name of Object.keys(DATASETS)) {
    const n = meta.counts?.[name];
    if (n === undefined) err(`meta.json: counts.${name} is missing`);
    else if (n !== data[name].length) err(`meta.json: counts.${name} is ${n} but ${name}.json has ${data[name].length}`);
  }
  for (const name of Object.keys(meta.counts ?? {})) if (!(name in DATASETS)) err(`meta.json: counts.${name} has no data file`);
}

for (const [name, n] of Object.entries(EXPECTED)) {
  if (data[name].length !== n) err(`${name}: expected ${n}, found ${data[name].length}`);
}

// ---------------------------------------------------------------------------
// Checks shared by every dataset

const index = {};
for (const [name, spec] of Object.entries(DATASETS)) {
  index[name] = new Map();
  const slugs = new Set();
  for (const item of data[name]) {
    const where = `${name}/${item?.id ?? '?'}`;
    if (!item || typeof item !== 'object') {
      err(`${where}: every record must be an object`);
      continue;
    }
    if (typeof item.id !== 'string' || !spec.id.test(item.id)) err(`${where}: bad id`);
    if (index[name].has(item.id)) err(`${where}: duplicate id`);
    index[name].set(item.id, item);
    for (const lang of ['en', 'fr']) {
      const v = item.name?.[lang];
      if (typeof v !== 'string' || !v.trim()) err(`${where}: missing name.${lang}`);
      else if (v !== v.trim() || /\s{2,}/.test(v)) err(`${where}: name.${lang} has stray whitespace`);
    }
    if (item.aliases !== undefined && (!Array.isArray(item.aliases) || item.aliases.some((a) => typeof a !== 'string' || !a.trim())))
      err(`${where}: aliases must be non-empty strings`);
    for (const key of ['coordinates', 'capitalCoordinates']) {
      const c = item[key];
      if (c === undefined) continue;
      if (typeof c.lat !== 'number' || typeof c.lng !== 'number') err(`${where}: ${key} must have numeric lat/lng`);
      else if (c.lat < BBOX.minLat || c.lat > BBOX.maxLat || c.lng < BBOX.minLng || c.lng > BBOX.maxLng)
        err(`${where}: ${key} (${c.lat}, ${c.lng}) is outside Cameroon`);
    }
    if (spec.slug) {
      if (typeof item.slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.slug)) err(`${where}: bad slug "${item.slug}"`);
      else if (slugs.has(item.slug)) err(`${where}: duplicate slug "${item.slug}"`);
      slugs.add(item.slug);
    }
  }
}

// References between datasets.
for (const [name, spec] of Object.entries(DATASETS)) {
  for (const item of data[name]) {
    for (const [field, target] of Object.entries(spec.refs)) {
      const v = item[field];
      if (v === undefined) continue;
      for (const id of Array.isArray(v) ? v : [v]) {
        if (!index[target].has(id)) err(`${name}/${item.id}: unknown ${field} ${id} (not in ${target}.json)`);
      }
    }
  }
}
if (errors.length) finish();

// ---------------------------------------------------------------------------
// Administrative hierarchy

for (const r of data.regions) {
  if (!/^CM-[A-Z]{2}$/.test(r.iso ?? '')) err(`regions/${r.id}: bad ISO 3166-2 code`);
  if (!r.capital) err(`regions/${r.id}: missing capital`);
}
for (const d of data.divisions) {
  if (!d.regionId) err(`divisions/${d.id}: missing regionId`);
  else if (!d.id.startsWith(d.regionId)) err(`divisions/${d.id}: id does not start with regionId`);
}
for (const s of data.subdivisions) {
  if (!s.divisionId || !s.regionId) err(`subdivisions/${s.id}: missing divisionId or regionId`);
  else {
    if (index.divisions.get(s.divisionId).regionId !== s.regionId) err(`subdivisions/${s.id}: regionId does not match its division`);
    if (!s.id.startsWith(s.divisionId)) err(`subdivisions/${s.id}: id does not start with divisionId`);
  }
}
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const perSub = new Map();
for (const l of data.localities) {
  if (!l.subdivisionId) {
    err(`localities/${l.id}: missing subdivisionId`);
    continue;
  }
  if (!l.id.startsWith(l.subdivisionId + '-')) err(`localities/${l.id}: id does not start with subdivisionId`);
  const key = l.subdivisionId + ':' + norm(l.name.fr ?? '');
  if (perSub.has(key)) err(`localities/${l.id}: same name as ${perSub.get(key)} in the same subdivision`);
  perSub.set(key, l.id);
}
// A city's subdivisions belong to its division, and a subdivision belongs to one city at most.
const inCity = new Map();
for (const c of data.cities) {
  if (index.divisions.get(c.divisionId)?.regionId !== c.regionId) err(`cities/${c.id}: regionId does not match its division`);
  for (const id of c.subdivisionIds ?? []) {
    if (index.subdivisions.get(id)?.divisionId !== c.divisionId) err(`cities/${c.id}: ${id} is not in division ${c.divisionId}`);
    if (inCity.has(id)) err(`cities/${c.id}: ${id} is already in city ${inCity.get(id)}`);
    inCity.set(id, c.id);
  }
}
// Languages: codes, scopes and unique names (a dropdown must not show the same label twice).
const SCOPES = ['cameroon', 'africa', 'world'];
const langNames = { en: new Map(), fr: new Map() };
const iso1 = new Map();
for (const l of data.languages) {
  const where = `languages/${l.id}`;
  if (l.iso6391 !== undefined && !/^[a-z]{2}$/.test(l.iso6391)) err(`${where}: bad iso6391`);
  if (l.iso6391) {
    if (iso1.has(l.iso6391)) err(`${where}: iso6391 ${l.iso6391} already used by ${iso1.get(l.iso6391)}`);
    iso1.set(l.iso6391, l.id);
  }
  if (!Array.isArray(l.scopes) || !l.scopes.length || l.scopes.some((x) => !SCOPES.includes(x)) || new Set(l.scopes).size !== l.scopes.length)
    err(`${where}: scopes must be a non-empty subset of ${SCOPES.join(', ')}`);
  if (l.scopes?.includes('world') !== !!l.iso6391) err(`${where}: "world" is for the languages with an ISO 639-1 code`);
  if (l.countries !== undefined && (!Array.isArray(l.countries) || l.countries.some((c) => !/^[A-Z]{2}$/.test(c))))
    err(`${where}: countries must be ISO 3166-1 alpha-2 codes`);
  if (l.nativeName !== undefined && (typeof l.nativeName !== 'string' || !l.nativeName.trim())) err(`${where}: empty nativeName`);
  for (const lang of ['en', 'fr']) {
    const k = norm(l.name[lang]);
    if (langNames[lang].has(k)) err(`${where}: name.${lang} "${l.name[lang]}" is also used by ${langNames[lang].get(k)}`);
    langNames[lang].set(k, l.id);
  }
}

// Every division has at least one subdivision, every region at least one division.
const withSubs = new Set(data.subdivisions.map((s) => s.divisionId));
const withDivs = new Set(data.divisions.map((d) => d.regionId));
for (const d of data.divisions) if (!withSubs.has(d.id)) err(`divisions/${d.id}: has no subdivisions`);
for (const r of data.regions) if (!withDivs.has(r.id)) err(`regions/${r.id}: has no divisions`);

finish();

function finish() {
  if (errors.length) {
    console.error(`✗ ${errors.length} problem(s) in ${dir}:`);
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }
  const c = Object.fromEntries(Object.keys(DATASETS).map((k) => [k, data[k].length]));
  console.log(`✓ data is valid (v${meta.dataVersion})`, c);
}
