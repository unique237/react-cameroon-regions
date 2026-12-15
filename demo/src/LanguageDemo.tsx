import { useState } from 'react';
import { LanguageSelect, getLanguage, type Lang, type Language, type LanguageScope } from 'react-cameroon-regions';

const T = {
  en: {
    title: 'Languages',
    intro: 'Every language of Cameroon, the widely spoken African languages and the world languages, in alphabetical order. Type a name in English, French or the language itself.',
    scope: 'List',
    scopes: { all: 'All', cameroon: 'Cameroon', africa: 'Africa', world: 'World' },
    display: 'Label',
    displays: { name: 'Name', native: 'Native name', both: 'Both' },
    selected: 'Selected',
    none: 'Nothing selected yet',
  },
  fr: {
    title: 'Langues',
    intro: 'Toutes les langues du Cameroun, les langues africaines les plus parlées et les langues du monde, par ordre alphabétique. Tapez un nom en français, en anglais ou dans la langue elle-même.',
    scope: 'Liste',
    scopes: { all: 'Toutes', cameroon: 'Cameroun', africa: 'Afrique', world: 'Monde' },
    display: 'Libellé',
    displays: { name: 'Nom', native: 'Nom natif', both: 'Les deux' },
    selected: 'Sélection',
    none: 'Aucune sélection',
  },
};

type Scope = LanguageScope | 'all';
type Display = 'name' | 'native' | 'both';

export function LanguageDemo({ lang, native }: { lang: Lang; native: boolean }) {
  const t = T[lang];
  const [scope, setScope] = useState<Scope>('cameroon');
  const [display, setDisplay] = useState<Display>('name');
  const [value, setValue] = useState<{ id: string | null; custom?: string }>({ id: 'ewo' });
  const language: Language | undefined = value.id ? getLanguage(value.id) : undefined;

  return (
    <section className="card">
      <div className="card-head">
        <h2>{t.title}</h2>
        <div className="controls">
          <label>
            {t.scope}{' '}
            <select value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
              {(Object.keys(t.scopes) as Scope[]).map((s) => (
                <option key={s} value={s}>
                  {t.scopes[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.display}{' '}
            <select value={display} onChange={(e) => setDisplay(e.target.value as Display)}>
              {(Object.keys(t.displays) as Display[]).map((d) => (
                <option key={d} value={d}>
                  {t.displays[d]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <p className="note">{t.intro}</p>
      <LanguageSelect
        value={value.id}
        customValue={value.custom ?? null}
        onChange={(id, _l, custom) => setValue({ id, custom })}
        scope={scope === 'all' ? undefined : scope}
        display={display}
        preferred={['fra', 'eng']}
        searchable={!native}
        allowCustom
      />
      <div className="out">
        <div>
          <h3>{t.selected}</h3>
          <p className="address">{language ? `${language.name[lang]} (${language.id})` : (value.custom ?? t.none)}</p>
        </div>
        <div>
          <pre>{JSON.stringify(language ?? (value.custom ? { custom: value.custom } : null), null, 2)}</pre>
        </div>
      </div>
    </section>
  );
}
