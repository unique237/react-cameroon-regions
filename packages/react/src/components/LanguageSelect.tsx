import { useMemo, useState } from 'react';
import { getLanguage, getLanguageLabel, getName } from 'cameroon-regions';
import type { Lang, Language, LanguageScope } from 'cameroon-regions';
import { useLang } from '../context';
import { useLanguages } from '../hooks';
import { messages } from '../i18n';
import { SearchableSelect, type SearchableSelectProps, type SelectOption } from './SearchableSelect';

export interface LanguageSelectProps
  extends Omit<
    SearchableSelectProps,
    'options' | 'value' | 'onChange' | 'noResultsText' | 'clearLabel' | 'toggleLabel' | 'customText' | 'onCustom'
  > {
  /**
   * Controlled selected language (null for none). An ISO 639-3 code ("ewo"), but an ISO 639-1 code
   * or language tag ("fr", "fr-CM") works too. `onChange` always reports the ISO 639-3 code.
   */
  value?: string | null;
  /** Initial language when uncontrolled. */
  defaultValue?: string | null;
  /** Called with the ISO 639-3 code and the language; with allowCustom, `custom` is the typed text. */
  onChange?: (id: string | null, language: Language | null, custom?: string) => void;
  /** Language of the labels and of the alphabetical order. Defaults to the provider's, then English. */
  lang?: Lang;
  /**
   * Which languages to offer: "cameroon" (Cameroon's ~300 languages plus English and French), "africa",
   * "world" (ISO 639-1), or several, e.g. ['cameroon', 'world']. Default: all ~600.
   */
  scope?: LanguageScope | LanguageScope[];
  /** Only languages spoken in this country (ISO 3166-1 alpha-2, e.g. "CM", "NG"). */
  country?: string;
  /** "name" (default) → Swahili, "native" → Kiswahili, "both" → Swahili (Kiswahili). */
  display?: 'name' | 'native' | 'both';
  /** Codes to show first, in this order, e.g. ['fra', 'eng']. The rest stays alphabetical. */
  preferred?: string[];
  /** Keep only the languages for which this returns true. */
  filter?: (language: Language) => boolean;
  /** Custom option label. */
  getOptionLabel?: (language: Language, lang: Lang) => string;
  /** Free text typed for a language that is not in the list (shown when `value` is null). */
  customValue?: string | null;
  noResultsText?: string;
}

/** Select a language: every language of Cameroon, widely spoken African languages and world languages. */
export function LanguageSelect(props: LanguageSelectProps) {
  const {
    value,
    defaultValue = null,
    onChange,
    lang: langProp,
    scope,
    country,
    display = 'name',
    preferred,
    filter,
    getOptionLabel,
    customValue,
    placeholder,
    noResultsText,
    ...rest
  } = props;
  const lang = useLang(langProp);
  const all = useLanguages({ lang, scope, country });
  const preferredKey = preferred?.join(',');
  const items = useMemo(() => {
    const visible = filter ? all.filter(filter) : all;
    if (!preferred?.length) return visible;
    const first = preferred.map((k) => getLanguage(k)?.id).filter(Boolean) as string[];
    const top = first.map((id) => visible.find((l) => l.id === id)).filter((l): l is Language => !!l);
    return [...top, ...visible.filter((l) => !top.includes(l))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, filter, preferredKey]);
  const options: SelectOption[] = useMemo(() => {
    const other: Lang = lang === 'en' ? 'fr' : 'en';
    return items.map((l) => ({
      value: l.id,
      label: getOptionLabel ? getOptionLabel(l, lang) : getLanguageLabel(l, lang, display),
      keywords: [getName(l, other), l.nativeName, l.id, l.iso6391, ...(l.aliases ?? [])].filter((k): k is string => !!k),
    }));
  }, [items, lang, display, getOptionLabel]);

  const [inner, setInner] = useState<string | null>(defaultValue);
  const [innerCustom, setInnerCustom] = useState<string | null>(null);
  const controlled = value !== undefined;
  const current = getLanguage(controlled ? value : inner)?.id ?? null;
  const shown = current && items.some((l) => l.id === current) ? current : null;
  const custom = customValue !== undefined ? customValue : innerCustom;
  const m = messages[lang];

  return (
    <SearchableSelect
      {...rest}
      options={options}
      value={shown}
      onChange={(id) => {
        if (!controlled) setInner(id);
        setInnerCustom(null);
        onChange?.(id, id ? (items.find((l) => l.id === id) ?? null) : null);
      }}
      customText={shown ? null : custom}
      onCustom={(text) => {
        if (!controlled) setInner(null);
        setInnerCustom(text);
        onChange?.(null, null, text);
      }}
      customOptionLabel={rest.customOptionLabel ?? m.customOption}
      placeholder={placeholder ?? m.language.placeholder}
      noResultsText={noResultsText ?? m.noResults}
      clearLabel={m.clear}
      toggleLabel={m.toggle}
      aria-label={props['aria-label'] ?? (props['aria-labelledby'] ? undefined : m.language.label)}
    />
  );
}
