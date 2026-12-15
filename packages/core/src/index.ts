/**
 * cameroon-regions: framework-free helpers for Cameroon's administrative divisions.
 * Everything here works in Node, browsers, workers and React Server Components.
 * Re-exported by react-cameroon-regions (main entry and "react-cameroon-regions/core")
 * and used by express-cameroon-regions.
 */
import { cities, divisions, meta, regions, subdivisions } from './generated/admin';
import { localities } from './generated/localities';
import { languages } from './generated/languages';
import type {
  AnyUnit,
  City,
  Division,
  Lang,
  Language,
  LanguageScope,
  Level,
  Locality,
  Region,
  SearchResult,
  Subdivision,
} from './types';

export type * from './types';
export { meta };

// ---------------------------------------------------------------------------
// Text utilities

/** Lowercases, removes accents and collapses punctuation: "Yaoundé-I" → "yaounde i". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Display name of a unit in the given language (defaults to English). */
export function getName(unit: { name: { en: string; fr: string } }, lang: Lang = 'en'): string {
  return unit.name[lang] ?? unit.name.en;
}

const collators: Partial<Record<Lang, Intl.Collator>> = {};
const collator = (lang: Lang) => (collators[lang] ??= new Intl.Collator(lang, { sensitivity: 'base', numeric: true }));

/** Returns a new array sorted by display name in the given language. */
export function sortByName<T extends { name: { en: string; fr: string } }>(list: readonly T[], lang: Lang = 'en'): T[] {
  const c = collator(lang);
  return [...list].sort((a, b) => c.compare(getName(a, lang), getName(b, lang)));
}

// ---------------------------------------------------------------------------
// Indexes (built on first use)

// One map per level, so looking up a division never pulls locality data into a bundle.
const maps: Partial<Record<string, Map<string, AnyUnit>>> = {};
function mapOf(key: string, list: readonly AnyUnit[]): Map<string, AnyUnit> {
  let m = maps[key];
  if (!m) {
    m = new Map(list.map((u) => [u.id, u]));
    maps[key] = m;
  }
  return m;
}
const regionMap = () => mapOf('r', regions);
const divisionMap = () => mapOf('d', divisions);
const subdivisionMap = () => mapOf('s', subdivisions);
const localityMap = () => mapOf('l', localities);

const groupCache = new Map<string, Map<string, unknown[]>>();
function groupBy<T>(key: string, list: readonly T[], pick: (t: T) => string): Map<string, T[]> {
  let g = groupCache.get(key) as Map<string, T[]> | undefined;
  if (!g) {
    g = new Map();
    for (const item of list) {
      const k = pick(item);
      const arr = g.get(k);
      if (arr) arr.push(item);
      else g.set(k, [item]);
    }
    groupCache.set(key, g as Map<string, unknown[]>);
  }
  return g;
}

/** Level of an id: "CM002" → region, "CM002007" → division, "CM002007001" → subdivision, "CM002007001-004" → locality. */
export function getLevel(id: string): Level | undefined {
  if (/^CM\d{3}$/.test(id)) return 'region';
  if (/^CM\d{6}$/.test(id)) return 'division';
  if (/^CM\d{9}$/.test(id)) return 'subdivision';
  if (/^CM\d{9}-\d+$/.test(id)) return 'locality';
  return undefined;
}

/** Any unit by id, whatever its level. */
export function getById(id: string): AnyUnit | undefined {
  switch (getLevel(id)) {
    case 'region':
      return regionMap().get(id);
    case 'division':
      return divisionMap().get(id);
    case 'subdivision':
      return subdivisionMap().get(id);
    case 'locality':
      return localityMap().get(id);
    default:
      return undefined;
  }
}

// ---------------------------------------------------------------------------
// Regions

/** All 10 regions, sorted by name in `lang`. */
export function getRegions(lang: Lang = 'en'): Region[] {
  return sortByName(regions, lang);
}

/** A region by P-code ("CM002"), ISO code ("CM-CE"), slug ("far-north") or name in either language ("Extrême-Nord"). */
export function getRegion(key: string): Region | undefined {
  const k = normalize(key);
  return regions.find(
    (r) =>
      r.id === key ||
      r.iso.toLowerCase() === key.toLowerCase() ||
      normalize(r.slug) === k ||
      normalize(r.name.en) === k ||
      normalize(r.name.fr) === k,
  );
}

// ---------------------------------------------------------------------------
// Divisions

/** Divisions of a region (or all 58 when `regionId` is omitted), sorted by name. */
export function getDivisions(regionId?: string | null, lang: Lang = 'en'): Division[] {
  if (regionId === undefined) return sortByName(divisions, lang);
  if (!regionId) return [];
  return sortByName(groupBy('div', divisions, (d) => d.regionId).get(regionId) ?? [], lang);
}

export function getDivision(id: string): Division | undefined {
  return divisionMap().get(id) as Division | undefined;
}

// ---------------------------------------------------------------------------
// Subdivisions

/** Subdivisions of a division (or all 360 when `divisionId` is omitted), sorted by name. */
export function getSubdivisions(divisionId?: string | null, lang: Lang = 'en'): Subdivision[] {
  if (divisionId === undefined) return sortByName(subdivisions, lang);
  if (!divisionId) return [];
  return sortByName(groupBy('sub', subdivisions, (s) => s.divisionId).get(divisionId) ?? [], lang);
}

/** Every subdivision of a region, sorted by name. */
export function getSubdivisionsOfRegion(regionId: string, lang: Lang = 'en'): Subdivision[] {
  return sortByName(groupBy('subByRegion', subdivisions, (s) => s.regionId).get(regionId) ?? [], lang);
}

export function getSubdivision(id: string): Subdivision | undefined {
  return subdivisionMap().get(id) as Subdivision | undefined;
}

// ---------------------------------------------------------------------------
// Localities

/**
 * Localities (towns, quarters, villages, areas) of a subdivision, sorted by name. A city id
 * ("yaounde") returns the localities of all its subdivisions. Unknown ids return [].
 */
export function getLocalities(subdivisionId?: string | null, lang: Lang = 'en'): Locality[] {
  if (subdivisionId === undefined) return sortByName(localities, lang);
  if (!subdivisionId) return [];
  const bySub = groupBy('loc', localities, (l) => l.subdivisionId);
  const city = getCity(subdivisionId);
  if (city) return sortByName(city.subdivisionIds.flatMap((id) => bySub.get(id) ?? []), lang);
  return sortByName(bySub.get(subdivisionId) ?? [], lang);
}

export function getLocality(id: string): Locality | undefined {
  return localityMap().get(id) as Locality | undefined;
}

/** Whether the dataset has localities for this subdivision (or city). */
export function hasLocalities(subdivisionId: string | null | undefined): boolean {
  if (!subdivisionId) return false;
  const bySub = groupBy('loc', localities, (l) => l.subdivisionId);
  const city = getCity(subdivisionId);
  return city ? city.subdivisionIds.some((id) => bySub.has(id)) : bySub.has(subdivisionId);
}

// ---------------------------------------------------------------------------
// Cities (Yaoundé, Douala, … : one city, several subdivisions)

let cityIndex: Map<string, City> | undefined;
const cityMap = () => (cityIndex ??= new Map(cities.map((c) => [c.id, c])));

/** Cities divided into several subdivisions, sorted by name; optionally only those of a division. */
export function getCities(divisionId?: string | null, lang: Lang = 'en'): City[] {
  if (divisionId === null) return [];
  return sortByName(divisionId === undefined ? cities : cities.filter((c) => c.divisionId === divisionId), lang);
}

/** A city by id ("yaounde"). */
export function getCity(id: string | null | undefined): City | undefined {
  return id ? cityMap().get(id) : undefined;
}

/** The city a subdivision belongs to: getCityOf("CM002007001") → Yaoundé. */
export function getCityOf(subdivisionId: string | null | undefined): City | undefined {
  if (!subdivisionId) return undefined;
  return cities.find((c) => c.subdivisionIds.includes(subdivisionId));
}

// ---------------------------------------------------------------------------
// Hierarchy

/** Parents of a unit, outermost first: getAncestors("CM002007001") → [Centre, Mfoundi]. */
export function getAncestors(id: string): AnyUnit[] {
  const level = getLevel(id);
  if (!level || level === 'region') return [];
  const ids =
    level === 'division'
      ? [id.slice(0, 5)]
      : level === 'subdivision'
        ? [id.slice(0, 5), id.slice(0, 8)]
        : [id.slice(0, 5), id.slice(0, 8), id.slice(0, 11)];
  return ids.map((i) => getById(i)).filter((u): u is AnyUnit => !!u);
}

/**
 * Full cascade value for any id, e.g. to pre-fill a form from a saved subdivision id.
 * A city id fills `subdivisionId` with the city id.
 */
export function getCascadeValue(id: string | null | undefined) {
  const v = { regionId: null, divisionId: null, subdivisionId: null, localityId: null } as {
    regionId: string | null;
    divisionId: string | null;
    subdivisionId: string | null;
    localityId: string | null;
  };
  const city = getCity(id);
  if (city) return { ...v, regionId: city.regionId, divisionId: city.divisionId, subdivisionId: city.id };
  if (!id || !getById(id)) return v;
  const level = getLevel(id);
  v.regionId = id.slice(0, 5);
  if (level !== 'region') v.divisionId = id.slice(0, 8);
  if (level === 'subdivision' || level === 'locality') v.subdivisionId = id.slice(0, 11);
  if (level === 'locality') v.localityId = id;
  return v;
}

/** "Yaoundé I, Mfoundi, Centre" */
export function formatAddress(id: string, lang: Lang = 'en', separator = ', '): string {
  const city = getCity(id);
  if (city) return [city, getById(city.divisionId), getById(city.regionId)].map((x) => getName(x!, lang)).join(separator);
  const u = getById(id);
  if (!u) return '';
  return [u, ...getAncestors(id).reverse()].map((x) => getName(x, lang)).join(separator);
}

// ---------------------------------------------------------------------------
// Search

export interface SearchOptions {
  /** Levels to search. Default: region, division, subdivision, locality. */
  levels?: Level[];
  lang?: Lang;
  /** Maximum number of results. Default 20. */
  limit?: number;
  /** Only return units inside this region, division or subdivision id. */
  within?: string;
}

const LEVEL_ORDER: Level[] = ['region', 'division', 'subdivision', 'locality'];
const LISTS: Record<Level, () => readonly AnyUnit[]> = {
  region: () => regions,
  division: () => divisions,
  subdivision: () => subdivisions,
  locality: () => localities,
};

/** Scores how well `q` (normalized) matches a name: 0 = no match. */
export function matchScore(q: string, name: string): number {
  const n = normalize(name);
  if (!q) return 1;
  if (n === q) return 100;
  if (n.startsWith(q)) return 80;
  if (n.split(' ').some((w) => w.startsWith(q))) return 60;
  if (n.includes(q)) return 40;
  const compact = q.replace(/ /g, '');
  if (compact && n.replace(/ /g, '').includes(compact)) return 30;
  return 0;
}

/**
 * Accent-insensitive search across both languages and known aliases.
 * search("yaounde 1") → Yaoundé I; search("ngaoundere") → Ngaoundéré + its subdivisions.
 */
export function search(query: string, options: SearchOptions = {}): SearchResult[] {
  const { levels = LEVEL_ORDER, lang = 'en', limit = 20, within } = options;
  const q = normalize(query);
  if (!q) return [];
  const results: SearchResult[] = [];
  for (const level of LEVEL_ORDER) {
    if (!levels.includes(level)) continue;
    for (const item of LISTS[level]()) {
      if (within && !item.id.startsWith(within)) continue;
      const names = [item.name.en, item.name.fr, ...((item as { aliases?: string[] }).aliases ?? [])];
      let best = 0;
      for (const n of names) best = Math.max(best, matchScore(q, n));
      if (!best) continue;
      results.push({
        level,
        id: item.id,
        item,
        name: getName(item, lang),
        path: getAncestors(item.id).map((a) => getName(a, lang)),
        // Higher levels first on ties: "Douala" the town before its quarters.
        score: best - LEVEL_ORDER.indexOf(level) * 2,
      });
    }
  }
  const c = collator(lang);
  results.sort((a, b) => b.score - a.score || c.compare(a.name, b.name));
  return results.slice(0, limit);
}

// ---------------------------------------------------------------------------
// Languages (independent of the administrative units)

export interface LanguageOptions {
  /** Display language, for sorting. Default "en". */
  lang?: Lang;
  /** Only languages in this list (or in any of these lists). Default: all of them. */
  scope?: LanguageScope | LanguageScope[];
  /** Only languages spoken in this country (ISO 3166-1 alpha-2, e.g. "NG"). */
  country?: string;
}

function inScope(l: Language, scope: LanguageOptions['scope'], country?: string): boolean {
  if (scope && !(Array.isArray(scope) ? scope : [scope]).some((s) => l.scopes.includes(s))) return false;
  if (country && !l.countries?.includes(country.toUpperCase())) return false;
  return true;
}

/**
 * Languages, sorted by name in `lang`: getLanguages({ scope: 'cameroon' }) → Abar, Afade, Aghem, …
 * About 600 in all: every language of Cameroon, widely spoken African languages, the ISO 639-1 world languages.
 */
export function getLanguages(options: LanguageOptions = {}): Language[] {
  const { lang = 'en', scope, country } = options;
  return sortByName(scope || country ? languages.filter((l) => inScope(l, scope, country)) : languages, lang);
}

let languageIndex: Map<string, Language> | undefined;
const languageMap = () => {
  if (!languageIndex) {
    languageIndex = new Map();
    for (const l of languages) {
      languageIndex.set(l.id, l);
      if (l.iso6391) languageIndex.set(l.iso6391, l);
    }
  }
  return languageIndex;
};

/**
 * A language by ISO 639-3 code ("ewo"), ISO 639-1 code ("sw"), language tag ("fr-CM") or name in
 * English, French or its own language ("Boulou", "Kiswahili").
 */
export function getLanguage(key: string | null | undefined): Language | undefined {
  if (!key) return undefined;
  const byCode = () => languageMap().get(key.toLowerCase().split(/[-_]/)[0]);
  const byName = () => {
    const k = normalize(key);
    return languages.find((l) => [l.name.en, l.name.fr, l.nativeName, ...(l.aliases ?? [])].some((n) => n && normalize(n) === k));
  };
  // "ga" is Irish (a code), "Ga" the language of Accra (a name).
  return /^[a-z]{2,3}([-_]|$)/.test(key) ? (byCode() ?? byName()) : (byName() ?? byCode());
}

/**
 * Label for a language: "name" (default) → "Swahili", "native" → "Kiswahili",
 * "both" → "Swahili (Kiswahili)". Falls back to the name when the native name is unknown or the same.
 */
export function getLanguageLabel(language: Language, lang: Lang = 'en', display: 'name' | 'native' | 'both' = 'name'): string {
  const name = getName(language, lang);
  const native = language.nativeName;
  if (display === 'name' || !native || normalize(native) === normalize(name)) return name;
  return display === 'native' ? native : `${name} (${native})`;
}

/** Accent-insensitive language search over names, native names, aliases and codes, best matches first. */
export function searchLanguages(query: string, options: LanguageOptions & { limit?: number } = {}): Language[] {
  const { lang = 'en', scope, country, limit = 20 } = options;
  const q = normalize(query);
  if (!q) return [];
  const scored: { l: Language; score: number }[] = [];
  for (const l of languages) {
    if (!inScope(l, scope, country)) continue;
    let best = l.id === q || l.iso6391 === q ? 90 : 0;
    for (const n of [l.name.en, l.name.fr, l.nativeName, ...(l.aliases ?? [])]) if (n) best = Math.max(best, matchScore(q, n));
    if (best) scored.push({ l, score: best });
  }
  const c = collator(lang);
  scored.sort((a, b) => b.score - a.score || c.compare(getName(a.l, lang), getName(b.l, lang)));
  return scored.slice(0, limit).map((s) => s.l);
}

// ---------------------------------------------------------------------------
// Options for any select library (react-select, MUI, Headless UI, native <select>...)

export interface Option {
  value: string;
  label: string;
}

export function toOptions(list: readonly { id: string; name: { en: string; fr: string } }[], lang: Lang = 'en'): Option[] {
  return list.map((u) => ({ value: u.id, label: getName(u, lang) }));
}

/** Raw (unsorted, frozen-by-convention) arrays, for advanced use. */
export const data = { regions, divisions, subdivisions, localities, cities, languages } as const;
