import { useMemo, useState } from 'react';
import { useLang } from '../context';
import { useDivisions, useLocalities, useRegions, useSubdivisions } from '../hooks';
import { messages } from '../i18n';
import { getCities, getCity, getName, getSubdivision, sortByName } from 'cameroon-regions';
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
    /** Clears an uncontrolled selection without calling onChange. */
    reset: () => value === undefined && setInner(null),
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
const own = <T extends { reset: unknown }>({ reset: _reset, ...s }: T) => s; // eslint-disable-line @typescript-eslint/no-unused-vars

export type RegionSelectProps = UnitSelectProps<Region>;

/** Select one of the 10 regions. */
export function RegionSelect(props: RegionSelectProps) {
  const lang = useLang(props.lang);
  const items = useRegions(lang);
  const s = useUnitSelect('region', items, props, lang);
  return <SearchableSelect {...strip(props)} {...own(s)} />;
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
  return <SearchableSelect {...strip(props)} {...own(s)} disabled={props.disabled || regionId === null || items.length === 0} />;
}

export interface SubdivisionSelectProps extends UnitSelectProps<Subdivision> {
  /** Parent division id. `undefined` lists all 360 subdivisions; `null` disables the select. */
  divisionId?: string | null;
  /**
   * Also offer the cities divided into several subdivisions, e.g. "Yaoundé (whole city)" right before
   * Yaoundé I–VII. Choosing one calls `onChange(cityId, null)` with a city id such as "yaounde"
   * (see `getCity`); pass it to LocalitySelect to list the quarters of the whole city.
   */
  includeCities?: boolean;
}

const isCity = (u: { id: string }): boolean => !u.id.startsWith('CM');

/** Select a subdivision (arrondissement), optionally limited to a division. */
export function SubdivisionSelect({ divisionId, includeCities, ...props }: SubdivisionSelectProps) {
  const lang = useLang(props.lang);
  const subs = useSubdivisions(divisionId, lang);
  const { filter, getOptionLabel, onChange } = props;
  const items = useMemo(() => {
    const visible = filter ? subs.filter(filter) : subs;
    if (!includeCities) return visible;
    // Cities are not subdivisions; they share the fields the select uses (id, name, aliases).
    return sortByName([...visible, ...(getCities(divisionId, lang) as unknown as Subdivision[])], lang);
  }, [subs, filter, includeCities, divisionId, lang]);
  const m = messages[lang];
  const s = useUnitSelect(
    'subdivision',
    items,
    {
      ...props,
      filter: undefined,
      getOptionLabel: (u, l) =>
        isCity(u) ? m.cityOption(getName(u, l)) : getOptionLabel ? getOptionLabel(u, l) : getName(u, l),
      onChange: onChange && ((id, item) => onChange(id, item && isCity(item) ? null : item)),
    },
    lang,
  );
  return <SearchableSelect {...strip(props)} {...own(s)} disabled={props.disabled || divisionId === null || items.length === 0} />;
}

export interface LocalitySelectProps extends Omit<UnitSelectProps<Locality>, 'onChange'> {
  /**
   * Parent subdivision id, or a city id ("yaounde") for the localities of the whole city, labelled
   * with their subdivision: "Bastos (Yaoundé I)". Disabled while null/undefined.
   */
  subdivisionId?: string | null;
  /** Placeholder shown when the subdivision has no localities in the dataset. */
  emptyPlaceholder?: string;
  /**
   * Let people type a place that is not in the list. When the text matches no locality, the list
   * offers “Use "…"”; choosing it calls `onChange(null, null, text)`. The hidden input (`name`)
   * then posts the text.
   */
  allowCustom?: boolean;
  /** Controlled free text (with allowCustom). */
  customValue?: string | null;
  /** `custom` is the typed text when the person chose their own entry (allowCustom). */
  onChange?: (id: string | null, item: Locality | null, custom?: string) => void;
}

/** Select a town, quarter or village in a subdivision (or in a whole city). */
export function LocalitySelect({ subdivisionId, emptyPlaceholder, allowCustom, customValue, ...props }: LocalitySelectProps) {
  const lang = useLang(props.lang);
  const items = useLocalities(subdivisionId, lang);
  const city = getCity(subdivisionId);
  const { getOptionLabel, onChange } = props;
  const [innerCustom, setInnerCustom] = useState<string | null>(null);
  const custom = customValue !== undefined ? customValue : innerCustom;
  const s = useUnitSelect(
    'locality',
    items,
    {
      ...props,
      getOptionLabel:
        getOptionLabel ??
        (city ? (l, lg) => `${getName(l, lg)} (${getName(getSubdivision(l.subdivisionId)!, lg)})` : undefined),
      onChange: (id, item) => {
        setInnerCustom(null);
        onChange?.(id, item);
      },
    },
    lang,
  );
  const chooseCustom = (text: string) => {
    s.reset();
    setInnerCustom(text);
    onChange?.(null, null, text);
  };
  const empty = !!subdivisionId && items.length === 0;
  const m = messages[lang];
  return (
    <SearchableSelect
      {...strip(props as UnitSelectProps<Locality>)}
      {...own(s)}
      allowCustom={allowCustom}
      customText={s.value ? null : custom}
      onCustom={chooseCustom}
      customOptionLabel={m.customOption}
      placeholder={empty && !allowCustom ? (emptyPlaceholder ?? m.noLocalities) : s.placeholder}
      disabled={props.disabled || !subdivisionId || (items.length === 0 && !allowCustom)}
    />
  );
}
