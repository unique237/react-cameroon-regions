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

/** A quarter, village or town inside a subdivision. `id` is "<subdivisionId>-<nnn>". */
export interface Locality {
  id: string;
  subdivisionId: string;
  name: LocalizedName;
  type?: 'quarter' | 'village' | 'town';
  coordinates?: Coordinates;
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
  counts: { regions: number; divisions: number; subdivisions: number; localities: number };
  sources: DataSource[];
}

/** A selection along the cascade. Every field is an id or null. */
export interface CascadeValue {
  regionId: string | null;
  divisionId: string | null;
  subdivisionId: string | null;
  localityId: string | null;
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
