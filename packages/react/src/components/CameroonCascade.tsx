import { useId, type CSSProperties, type ReactNode } from 'react';
import { useLang } from '../context';
import { useCascade } from '../hooks';
import { messages } from '../i18n';
import type { CascadeValue, Lang, Level } from 'cameroon-regions';
import type { SelectPart } from './SearchableSelect';
import { DivisionSelect, LocalitySelect, RegionSelect, SubdivisionSelect } from './selects';

const LEVELS: Level[] = ['region', 'division', 'subdivision', 'locality'];

export type CascadePart = SelectPart | 'cascade' | 'field' | 'label';

export interface CameroonCascadeProps {
  /** Controlled value. */
  value?: Partial<CascadeValue>;
  /** Initial value when uncontrolled. */
  defaultValue?: Partial<CascadeValue>;
  /** Called with the whole value whenever any level changes; lower levels are cleared. */
  onChange?: (value: CascadeValue, changed: Level) => void;
  /** Deepest level to show. Default "locality". */
  depth?: Level;
  lang?: Lang;
  /** Override the labels shown above each select. */
  labels?: Partial<Record<Level, ReactNode>>;
  /** Override the placeholder of each select. */
  placeholders?: Partial<Record<Level, string>>;
  /** Names of hidden inputs, for plain HTML form posts, e.g. { region: "region" }. */
  names?: Partial<Record<Level, string>>;
  /** Render labels. Default true. */
  showLabels?: boolean;
  /** Mark the visible levels as required (locality is never required). */
  required?: boolean;
  disabled?: boolean;
  /** Searchable comboboxes (default) or native selects. */
  searchable?: boolean;
  /**
   * Offer "Yaoundé (whole city)", "Douala (whole city)", … in the subdivision select. With a city
   * selected, the locality select lists the whole city; picking a quarter then sets its real
   * subdivision (Bastos → Yaoundé I). Until then `subdivisionId` holds the city id ("yaounde").
   */
  includeCities?: boolean;
  /** Let people type a locality that is not listed; it is returned as `value.customLocality`. */
  allowCustomLocality?: boolean;
  className?: string;
  classNames?: Partial<Record<CascadePart, string>>;
  style?: CSSProperties;
}

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

/** Region > division > subdivision > locality, wired together. */
export function CameroonCascade(props: CameroonCascadeProps) {
  const {
    value,
    defaultValue,
    onChange,
    depth = 'locality',
    labels = {},
    placeholders = {},
    names = {},
    showLabels = true,
    required,
    disabled,
    searchable,
    includeCities,
    allowCustomLocality,
    className,
    classNames = {},
    style,
  } = props;
  const lang = useLang(props.lang);
  const c = useCascade({ value, defaultValue, onChange, lang });
  const uid = useId().replace(/:/g, '');
  const m = messages[lang];
  const visible = LEVELS.slice(0, LEVELS.indexOf(depth) + 1);

  const { cascade, field, label, ...selectClassNames } = classNames;

  const common = (level: Level) => ({
    id: `crs-${uid}-${level}`,
    lang,
    name: names[level],
    placeholder: placeholders[level],
    required: required && level !== 'locality',
    searchable,
    classNames: selectClassNames,
    'aria-labelledby': showLabels ? `crs-${uid}-${level}-label` : undefined,
    'aria-label': showLabels ? undefined : m.label[level],
  });

  const renderField = (level: Level, control: ReactNode) => (
    <div key={level} className={cx('crs-field', `crs-field--${level}`, field)}>
      {showLabels && (
        <label id={`crs-${uid}-${level}-label`} htmlFor={`crs-${uid}-${level}`} className={cx('crs-label', label)}>
          {labels[level] ?? m.label[level]}
        </label>
      )}
      {control}
    </div>
  );

  return (
    <div className={cx('crs-cascade', className, cascade)} style={style} lang={lang}>
      {visible.map((level) => {
        switch (level) {
          case 'region':
            return renderField(level, <RegionSelect {...common(level)} disabled={disabled} value={c.value.regionId} onChange={c.setRegion} />);
          case 'division':
            return renderField(
              level,
              <DivisionSelect {...common(level)} disabled={disabled} regionId={c.value.regionId} value={c.value.divisionId} onChange={c.setDivision} />,
            );
          case 'subdivision':
            return renderField(
              level,
              <SubdivisionSelect
                {...common(level)}
                disabled={disabled}
                divisionId={c.value.divisionId}
                includeCities={includeCities}
                value={c.value.subdivisionId}
                onChange={c.setSubdivision}
              />,
            );
          case 'locality':
            return renderField(
              level,
              <LocalitySelect
                {...common(level)}
                disabled={disabled}
                subdivisionId={c.value.subdivisionId}
                value={c.value.localityId}
                allowCustom={allowCustomLocality}
                customValue={c.value.customLocality ?? null}
                onChange={(id, _item, custom) => (custom ? c.setCustomLocality(custom) : c.setLocality(id))}
              />,
            );
        }
      })}
    </div>
  );
}
