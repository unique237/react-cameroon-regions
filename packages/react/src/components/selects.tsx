import { useMemo, useState } from 'react';
import { useLang } from '../context';
import { useDivisions, useLocalities, useRegions, useSubdivisions } from '../hooks';
import { messages } from '../i18n';
import { getName } from 'cameroon-regions';
import type { Division, Lang, Level, Locality, Region, Subdivision } from 'cameroon-regions';
import { SearchableSelect, type SearchableSelectProps, type SelectOption } from './SearchableSelect';

type Unit = Region | Division | Subdivision | Locality;

export interface UnitSelectProps<T extends Unit>
  extends Omit<SearchableSelectProps, 'options' | 'value' | 'onChange' | 'noResultsText' | 'clearLabel' | 'toggleLabel'> {
  /** Controlled selected id (null for none). */
  value?: string | null;
  /** Initial id when uncontrolled. */
  defaultValue?: string | null;
  onChange?: (id: string | null, item: T | null) => void;
  /** Language for labels and sorting. Defaults to the provider's, then English. */
  lang?: Lang;
  /** Keep only the units for which this returns true. */
  filter?: (item: T) => boolean;
  /** Custom option label. */
  getOptionLabel?: (item: T, lang: Lang) => string;
  noResultsText?: string;
}

function useUnitSelect<T extends Unit>(level: Level, items: T[], props: UnitSelectProps<T>, lang: Lang) {
  const { value, defaultValue = null, onChange, filter, getOptionLabel } = props;
  const [inner, setInner] = useState<string | null>(defaultValue);
  const current = value !== undefined ? value : inner;
  const visible = useMemo(() => (filter ? items.filter(filter) : items), [items, filter]);
  const options: SelectOption[] = useMemo(
    () =>
      visible.map((u) => {
        const other: Lang = lang === 'en' ? 'fr' : 'en';
        return {
          value: u.id,
          label: getOptionLabel ? getOptionLabel(u, lang) : getName(u, lang),
          keywords: [getName(u, other), ...((u as { aliases?: string[] }).aliases ?? [])],
        };
      }),
    [visible, lang, getOptionLabel],
  );
  // A value that is not in the current list (e.g. parent changed) shows as empty.
  const shown = current && visible.some((u) => u.id === current) ? current : null;
  const handle = (id: string | null) => {
    if (value === undefined) setInner(id);
    onChange?.(id, id ? (visible.find((u) => u.id === id) ?? null) : null);
  };
  const m = messages[lang];
  return {
    options,
    value: shown,
    onChange: handle,
    placeholder: props.placeholder ?? m.placeholder[level],
    noResultsText: props.noResultsText ?? m.noResults,
    clearLabel: m.clear,
    toggleLabel: m.toggle,
    'aria-label': props['aria-label'] ?? (props['aria-labelledby'] ? undefined : m.label[level]),
  };
}

function strip<T extends Unit>(props: UnitSelectProps<T>) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { value, defaultValue, onChange, lang, filter, getOptionLabel, placeholder, noResultsText, ...rest } = props;
  return rest;
}

export type RegionSelectProps = UnitSelectProps<Region>;

/** Select one of the 10 regions. */
export function RegionSelect(props: RegionSelectProps) {
  const lang = useLang(props.lang);
  const items = useRegions(lang);
  const s = useUnitSelect('region', items, props, lang);
  return <SearchableSelect {...strip(props)} {...s} />;
}

export interface DivisionSelectProps extends UnitSelectProps<Division> {
  /** Parent region id. `undefined` lists all 58 divisions; `null` disables the select. */
  regionId?: string | null;
}

/** Select a division (département), optionally limited to a region. */
export function DivisionSelect({ regionId, ...props }: DivisionSelectProps) {
  const lang = useLang(props.lang);
  const items = useDivisions(regionId, lang);
  const s = useUnitSelect('division', items, props, lang);
  return <SearchableSelect {...strip(props)} {...s} disabled={props.disabled || regionId === null || items.length === 0} />;
}

export interface SubdivisionSelectProps extends UnitSelectProps<Subdivision> {
  /** Parent division id. `undefined` lists all 360 subdivisions; `null` disables the select. */
  divisionId?: string | null;
}

/** Select a subdivision (arrondissement), optionally limited to a division. */
export function SubdivisionSelect({ divisionId, ...props }: SubdivisionSelectProps) {
  const lang = useLang(props.lang);
  const items = useSubdivisions(divisionId, lang);
  const s = useUnitSelect('subdivision', items, props, lang);
  return <SearchableSelect {...strip(props)} {...s} disabled={props.disabled || divisionId === null || items.length === 0} />;
}

export interface LocalitySelectProps extends UnitSelectProps<Locality> {
  /** Parent subdivision id. Disabled while null/undefined or when no localities are listed. */
  subdivisionId?: string | null;
  /** Placeholder shown when the subdivision has no localities in the dataset. */
  emptyPlaceholder?: string;
}

/** Select a quarter or village in a subdivision. v1 covers the subdivisions of major cities. */
export function LocalitySelect({ subdivisionId, emptyPlaceholder, ...props }: LocalitySelectProps) {
  const lang = useLang(props.lang);
  const items = useLocalities(subdivisionId, lang);
  const s = useUnitSelect('locality', items, props, lang);
  const empty = !!subdivisionId && items.length === 0;
  return (
    <SearchableSelect
      {...strip(props)}
      {...s}
      placeholder={empty ? (emptyPlaceholder ?? messages[lang].noLocalities) : s.placeholder}
      disabled={props.disabled || !subdivisionId || items.length === 0}
    />
  );
}
