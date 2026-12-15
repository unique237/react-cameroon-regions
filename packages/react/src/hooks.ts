import { useCallback, useMemo, useRef, useState } from 'react';
import {
  getCascadeValue,
  getDivisions,
  getLanguages,
  type LanguageOptions,
  getLocalities,
  getRegions,
  getSubdivisions,
  search,
  type SearchOptions,
} from 'cameroon-regions';
import { useLang } from './context';
import type { CascadeValue, Division, Lang, Language, Level, Locality, Region, SearchResult, Subdivision } from 'cameroon-regions';

/** All regions, sorted in the active language. */
export function useRegions(lang?: Lang): Region[] {
  const l = useLang(lang);
  return useMemo(() => getRegions(l), [l]);
}

/**
 * Languages, sorted in the active language: useLanguages({ scope: 'cameroon' }).
 * Pass a stable `scope` (a string, or an array kept in a constant or useMemo).
 */
export function useLanguages(options: LanguageOptions = {}): Language[] {
  const l = useLang(options.lang);
  const { scope, country } = options;
  const key = Array.isArray(scope) ? scope.join(',') : scope;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => getLanguages({ lang: l, scope, country }), [l, key, country]);
}

/** Divisions of a region. `undefined` returns all divisions; `null` returns []. */
export function useDivisions(regionId?: string | null, lang?: Lang): Division[] {
  const l = useLang(lang);
  return useMemo(() => getDivisions(regionId, l), [regionId, l]);
}

/** Subdivisions of a division. `undefined` returns all subdivisions; `null` returns []. */
export function useSubdivisions(divisionId?: string | null, lang?: Lang): Subdivision[] {
  const l = useLang(lang);
  return useMemo(() => getSubdivisions(divisionId, l), [divisionId, l]);
}

/** Localities of a subdivision, or of a whole city ("yaounde"). `null`/`undefined` returns []. */
export function useLocalities(subdivisionId?: string | null, lang?: Lang): Locality[] {
  const l = useLang(lang);
  return useMemo(() => (subdivisionId ? getLocalities(subdivisionId, l) : []), [subdivisionId, l]);
}

/** Memoized accent-insensitive search. */
export function useCameroonSearch(query: string, options: SearchOptions = {}): SearchResult[] {
  const l = useLang(options.lang);
  const { levels, limit, within } = options;
  const levelsKey = levels?.join(',');
  return useMemo(
    () => search(query, { levels, limit, within, lang: l }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, levelsKey, limit, within, l],
  );
}

export const EMPTY_CASCADE: CascadeValue = { regionId: null, divisionId: null, subdivisionId: null, localityId: null };

export interface UseCascadeOptions {
  /** Controlled value. */
  value?: Partial<CascadeValue>;
  /** Initial value when uncontrolled. Pass any single id to `getCascadeValue` to build one. */
  defaultValue?: Partial<CascadeValue>;
  onChange?: (value: CascadeValue, changed: Level) => void;
  lang?: Lang;
}

export interface UseCascadeResult {
  value: CascadeValue;
  setRegion: (id: string | null) => void;
  setDivision: (id: string | null) => void;
  setSubdivision: (id: string | null) => void;
  setLocality: (id: string | null) => void;
  /** Sets a locality typed by the user (not in the list): `localityId` becomes null. */
  setCustomLocality: (text: string | null) => void;
  /** Sets every level from a single id (region, division, subdivision or locality). */
  setFromId: (id: string | null) => void;
  reset: () => void;
  regions: Region[];
  divisions: Division[];
  subdivisions: Subdivision[];
  localities: Locality[];
}

/**
 * State for a region > division > subdivision > locality cascade. Changing a level
 * clears the levels below it. Works controlled (`value` + `onChange`) or uncontrolled.
 */
export function useCascade(options: UseCascadeOptions = {}): UseCascadeResult {
  const { value: controlled, defaultValue, onChange, lang } = options;
  const [inner, setInner] = useState<CascadeValue>({ ...EMPTY_CASCADE, ...defaultValue });
  const value: CascadeValue = controlled ? { ...EMPTY_CASCADE, ...controlled } : inner;
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const commit = useCallback(
    (next: CascadeValue, changed: Level) => {
      if (!controlled) setInner(next);
      onChangeRef.current?.(next, changed);
    },
    [controlled],
  );

  const setRegion = useCallback(
    (id: string | null) => {
      if (id === valueRef.current.regionId) return;
      commit({ ...EMPTY_CASCADE, regionId: id }, 'region');
    },
    [commit],
  );
  const setDivision = useCallback(
    (id: string | null) => {
      const v = valueRef.current;
      if (id === v.divisionId) return;
      commit({ ...EMPTY_CASCADE, regionId: id ? id.slice(0, 5) : v.regionId, divisionId: id }, 'division');
    },
    [commit],
  );
  const setSubdivision = useCallback(
    (id: string | null) => {
      const v = valueRef.current;
      if (id === v.subdivisionId) return;
      commit(
        id ? { ...getCascadeValue(id) } : { ...v, subdivisionId: null, localityId: null },
        'subdivision',
      );
    },
    [commit],
  );
  const setLocality = useCallback(
    (id: string | null) => {
      const v = valueRef.current;
      if (id === v.localityId && !v.customLocality) return;
      if (id) return commit({ ...getCascadeValue(id) }, 'locality');
      const next: CascadeValue = { ...v, localityId: null };
      delete next.customLocality;
      commit(next, 'locality');
    },
    [commit],
  );
  const setCustomLocality = useCallback(
    (text: string | null) => {
      const v = valueRef.current;
      if (text === (v.customLocality ?? null) && !v.localityId) return;
      const next: CascadeValue = { ...v, localityId: null };
      if (text) next.customLocality = text;
      else delete next.customLocality;
      commit(next, 'locality');
    },
    [commit],
  );
  const setFromId = useCallback(
    (id: string | null) => {
      const next = getCascadeValue(id);
      const changed: Level = next.localityId ? 'locality' : next.subdivisionId ? 'subdivision' : next.divisionId ? 'division' : 'region';
      commit(next, changed);
    },
    [commit],
  );
  const reset = useCallback(() => commit({ ...EMPTY_CASCADE }, 'region'), [commit]);

  const regions = useRegions(lang);
  const divisions = useDivisions(value.regionId, lang);
  const subdivisions = useSubdivisions(value.divisionId, lang);
  const localities = useLocalities(value.subdivisionId, lang);

  return {
    value,
    setRegion,
    setDivision,
    setSubdivision,
    setLocality,
    setCustomLocality,
    setFromId,
    reset,
    regions,
    divisions,
    subdivisions,
    localities,
  };
}
