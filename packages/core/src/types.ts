/** Supported display languages. */
export type Lang = 'en' | 'fr';

export interface LocalizedName {
  en: string;
  fr: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

/** One of Cameroon's 10 regions. `id` is the OCHA P-code, e.g. "CM002" (Centre). */
export interface Region {
  id: string;
  /** ISO 3166-2 code, e.g. "CM-CE". */
  iso: string;
  slug: string;
  name: LocalizedName;
  /** Regional capital, e.g. "Yaoundé". */
  capital: string;
  capitalCoordinates?: Coordinates;
  /** Centroid of the region's area. */
  coordinates?: Coordinates;
}

/** One of the 58 divisions (départements). `id` is the P-code, e.g. "CM002007" (Mfoundi). */
export interface Division {
  id: string;
  regionId: string;
  slug: string;
  name: LocalizedName;
  /** Headquarters town (chef-lieu). */
  capital?: string;
  coordinates?: Coordinates;
  aliases?: string[];
}

/** One of the 360 subdivisions (arrondissements). `id` is the P-code, e.g. "CM002007001" (Yaoundé I). */
export interface Subdivision {
  id: string;
  divisionId: string;
  regionId: string;
  slug: string;
  name: LocalizedName;
  coordinates?: Coordinates;
  /** Other spellings and former names, used by search. */
  aliases?: string[];
}

/**
 * A place inside a subdivision. `id` is "<subdivisionId>-<nnn>".
 * `type`: "town" is the urban part of a commune (census "<TOWN> VILLE"), "quarter" a quarter of it,
 * "village" a village, and "area" a census grouping of villages (canton, lamidat, groupement, or the
 * rural part of a commune, "<TOWN> RURAL").
 */
export interface Locality {
  id: string;
  subdivisionId: string;
  name: LocalizedName;
  type?: 'quarter' | 'village' | 'town' | 'area';
  coordinates?: Coordinates;
  aliases?: string[];
}

/**
 * A city divided into several subdivisions: Yaoundé (Yaoundé I–VII), Douala (I–VI), Bafoussam, … 14 in all.
 * `id` is a slug ("yaounde"), never a P-code, so it cannot be mistaken for a subdivision id.
 */
export interface City {
  id: string;
  name: LocalizedName;
  regionId: string;
  divisionId: string;
  subdivisionIds: string[];
  aliases?: string[];
}

/** The lists a language belongs to. */
export type LanguageScope = 'cameroon' | 'africa' | 'world';

/**
 * A language. Independent of the administrative units. `id` is the ISO 639-3 code ("ewo" Ewondo,
 * "eng" English), permanent. `scopes`: "cameroon" = spoken in Cameroon (its ~300 languages plus the
 * official English and French), "africa" = African languages (all of Cameroon's and the widely spoken
 * ones), "world" = the ISO 639-1 languages.
 */
export interface Language {
  id: string;
  /** ISO 639-1 code when there is one ("en", "sw"). */
  iso6391?: string;
  name: LocalizedName;
  /** The language's own name for itself (Kiswahili, Ɓàsàa), when known and different from `name.en`. */
  nativeName?: string;
  scopes: LanguageScope[];
  /** ISO 3166-1 alpha-2 codes of the countries where it is a first language. */
  countries?: string[];
  /** Glottolog id: https://glottolog.org/resource/languoid/id/<glottocode> */
  glottocode?: string;
  aliases?: string[];
}

export type Level = 'region' | 'division' | 'subdivision' | 'locality';

export type AnyUnit = Region | Division | Subdivision | Locality;

export interface DataSource {
  name: string;
  use: string;
  license: string;
  url: string;
}

export interface DatasetMeta {
  dataVersion: string;
  updated: string;
  counts: { regions: number; divisions: number; subdivisions: number; localities: number; cities?: number; languages?: number };
  sources: DataSource[];
}

/** A selection along the cascade. Every field is an id or null. */
export interface CascadeValue {
  regionId: string | null;
  divisionId: string | null;
  subdivisionId: string | null;
  localityId: string | null;
  /** Free text typed for the locality when it is not in the list (CameroonCascade allowCustomLocality). */
  customLocality?: string | null;
}

export interface SearchResult {
  level: Level;
  id: string;
  item: AnyUnit;
  /** Display name in the requested language. */
  name: string;
  /** Names of the parents, outermost first, e.g. ["Centre", "Mfoundi"]. */
  path: string[];
  score: number;
}
