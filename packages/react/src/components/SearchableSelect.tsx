import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { matchScore, normalize } from 'cameroon-regions';

export type SelectPart = 'root' | 'input' | 'toggle' | 'clear' | 'listbox' | 'option' | 'empty' | 'native';

export interface SelectOption {
  value: string;
  label: string;
  /** Extra strings matched by the search box (aliases, other language). */
  keywords?: string[];
}

export interface SearchableSelectProps {
  options: SelectOption[];
  /** Selected option value, or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  /** Name of a hidden input carrying the selected id, for plain HTML forms. */
  name?: string;
  /** id of the text input, so an external <label htmlFor> can point at it. */
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  /** Show a type-to-filter combobox (default) or a native <select>. */
  searchable?: boolean;
  /** Show a clear button when a value is selected. Default true. */
  clearable?: boolean;
  noResultsText?: string;
  clearLabel?: string;
  toggleLabel?: string;
  className?: string;
  /** Extra class names per part. Every part also has a stable `crs-*` class. */
  classNames?: Partial<Record<SelectPart, string>>;
  /** Inline styles for the root element. */
  style?: CSSProperties;
  /**
   * Offer the typed text as an extra option when it matches no option exactly (combobox only).
   * Choosing it calls `onCustom`; show the chosen text back with `customText`.
   */
  allowCustom?: boolean;
  /** Free text currently chosen (shown when `value` is null; also posted by the hidden input). */
  customText?: string | null;
  onCustom?: (text: string) => void;
  /** Label of the free-text option. Default: Use “text”. */
  customOptionLabel?: (text: string) => string;
}

const CUSTOM = '\u0000custom';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

// Only what the widget needs to work. Everything visual lives in theme.css.
const S = {
  root: { position: 'relative', display: 'inline-block' } as CSSProperties,
  listbox: {
    position: 'absolute',
    zIndex: 1000,
    left: 0,
    right: 0,
    margin: 0,
    padding: 0,
    listStyle: 'none',
    maxHeight: '16rem',
    overflowY: 'auto',
    background: 'Canvas',
    color: 'CanvasText',
  } as CSSProperties,
};

/**
 * Accessible, searchable single select (WAI-ARIA combobox pattern). Used by every
 * Cameroon select, and exported so you can feed it your own options.
 */
export function SearchableSelect(props: SearchableSelectProps) {
  const {
    options,
    value,
    onChange,
    placeholder,
    disabled,
    required,
    name,
    id,
    searchable = true,
    clearable = true,
    noResultsText = 'No results',
    clearLabel = 'Clear selection',
    toggleLabel = 'Show options',
    className,
    classNames = {},
    style,
  } = props;
  const autoId = useId();
  const inputId = id ?? `crs-${autoId.replace(/:/g, '')}`;
  const listId = `${inputId}-listbox`;

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  if (!searchable) {
    return (
      <span className={cx('crs-select', 'crs-select--native', className, classNames.root)} style={style} data-disabled={disabled || undefined}>
        <select
          id={inputId}
          className={cx('crs-native', classNames.native)}
          value={selected ? selected.value : ''}
          onChange={(e) => onChange(e.target.value || null)}
          disabled={disabled}
          required={required}
          name={name}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
        >
          <option value="">{placeholder ?? ''}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </span>
    );
  }

  return (
    <Combobox
      {...props}
      inputId={inputId}
      listId={listId}
      selected={selected}
      clearable={clearable}
      noResultsText={noResultsText}
      clearLabel={clearLabel}
      toggleLabel={toggleLabel}
      classNames={classNames}
    />
  );
}

interface ComboboxProps extends SearchableSelectProps {
  inputId: string;
  listId: string;
  selected: SelectOption | null;
  classNames: Partial<Record<SelectPart, string>>;
}

function Combobox({
  options,
  onChange,
  placeholder,
  disabled,
  required,
  name,
  inputId,
  listId,
  selected,
  clearable,
  noResultsText,
  clearLabel,
  toggleLabel,
  className,
  classNames,
  style,
  allowCustom,
  customText,
  onCustom,
  customOptionLabel = (text) => `Use “${text}”`,
  ...aria
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return options;
    const scored: { o: SelectOption; s: number; i: number }[] = [];
    options.forEach((o, i) => {
      let s = matchScore(q, o.label);
      for (const k of o.keywords ?? []) s = Math.max(s, matchScore(q, k) - 1);
      if (s > 0) scored.push({ o, s, i });
    });
    const found = scored.sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.o);
    const text = query.trim().replace(/\s+/g, ' ');
    if (allowCustom && text && !options.some((o) => normalize(o.label) === q))
      found.push({ value: CUSTOM, label: customOptionLabel(text) });
    return found;
  }, [options, query, allowCustom, customOptionLabel]);
  const shownText = selected?.label ?? customText ?? '';

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  const openList = useCallback(() => {
    if (disabled) return;
    setOpen(true);
    const i = selected ? options.indexOf(selected) : 0;
    setActive(Math.max(0, i));
  }, [disabled, options, selected]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open, close]);

  // Keep the active option visible.
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);

  const choose = (o: SelectOption | null) => {
    if (o?.value === CUSTOM) onCustom?.(query.trim().replace(/\s+/g, ' '));
    else onChange(o ? o.value : null);
    close();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) openList();
        else setActive((a) => Math.min(filtered.length - 1, a + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) openList();
        else setActive((a) => Math.max(0, a - 1));
        break;
      case 'Home':
        if (open) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case 'End':
        if (open) {
          e.preventDefault();
          setActive(filtered.length - 1);
        }
        break;
      case 'Enter':
        if (open && filtered[active]) {
          e.preventDefault();
          choose(filtered[active]);
        }
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          close();
        }
        break;
      case 'Tab':
        close();
        break;
    }
  };

  const activeId = open && filtered[active] ? `${listId}-${active}` : undefined;

  return (
    <div
      ref={rootRef}
      className={cx('crs-select', className, classNames.root)}
      style={{ ...S.root, ...style }}
      data-open={open || undefined}
      data-disabled={disabled || undefined}
      data-has-value={selected || customText ? true : undefined}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        className={cx('crs-input', classNames.input)}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-label={aria['aria-label']}
        aria-labelledby={aria['aria-labelledby']}
        aria-required={required || undefined}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        placeholder={shownText || placeholder}
        value={open ? query : shownText}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!open) setOpen(true);
        }}
        onClick={() => (open ? undefined : openList())}
        onKeyDown={onKeyDown}
      />
      {name !== undefined && <input type="hidden" name={name} value={selected?.value ?? customText ?? ''} />}
      {clearable && (selected || customText) && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          className={cx('crs-clear', classNames.clear)}
          aria-label={clearLabel}
          onClick={() => {
            choose(null);
            inputRef.current?.focus();
          }}
        >
          ×
        </button>
      )}
      <button
        type="button"
        tabIndex={-1}
        className={cx('crs-toggle', classNames.toggle)}
        aria-label={toggleLabel}
        aria-controls={listId}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          if (open) close();
          else {
            openList();
            inputRef.current?.focus();
          }
        }}
      >
        ▾
      </button>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        className={cx('crs-listbox', classNames.listbox)}
        style={S.listbox}
        hidden={!open}
      >
        {open &&
          filtered.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              data-custom={o.value === CUSTOM || undefined}
              data-index={i}
              role="option"
              aria-selected={selected?.value === o.value}
              data-active={i === active || undefined}
              className={cx('crs-option', o.value === CUSTOM && 'crs-option--custom', classNames.option)}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(o)}
            >
              {o.label}
            </li>
          ))}
        {open && filtered.length === 0 && (
          <li role="presentation" className={cx('crs-empty', classNames.empty)}>
            {noResultsText}
          </li>
        )}
      </ul>
    </div>
  );
}
