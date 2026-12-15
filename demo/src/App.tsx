import { useEffect, useState } from 'react';
import {
  CameroonCascade,
  CameroonRegionsProvider,
  EMPTY_CASCADE,
  formatAddress,
  meta,
  useCameroonSearch,
  type CascadeValue,
  type Lang,
  type Level,
} from 'react-cameroon-regions';
import { SupportBanner, SupportPage } from './Support';
import { TutorialPage } from './Tutorial';
import { LanguageDemo } from './LanguageDemo';

type Page = 'demo' | 'tutorial' | 'support';

/** Hash routes, so the static GitHub Pages site needs no server rewrites: #/, #/tutorial, #/tutorial/3, #/support */
function parseHash(): { page: Page; anchor?: string } {
  const [, page, sub] = window.location.hash.split('/');
  if (page === 'tutorial') return { page, anchor: sub ? `step-${sub}` : undefined };
  if (page === 'support') return { page };
  return { page: 'demo' };
}

function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => {
    const el = route.anchor && document.getElementById(route.anchor);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo(0, 0);
  }, [route]);
  return route;
}

const T = {
  en: {
    tagline: "Cascading, searchable, bilingual selects for Cameroon's administrative divisions.",
    try: 'Try it',
    depth: 'Depth',
    native: 'Native selects',
    theme: 'Dark mode',
    value: 'Value',
    address: 'Address',
    none: 'Nothing selected yet',
    search: 'Search everything',
    searchPh: 'Try "bastos", "ngaoundere 2" or "pete-bandjoun"',
    install: 'Install',
    usage: 'Usage',
    stats: 'In the dataset',
    levels: { region: 'Regions', division: 'Divisions', subdivision: 'Subdivisions', locality: 'Localities' } as Record<Level, string>,
    note: 'Every subdivision has its towns, quarters and villages from the 2005 census. Missing a quarter? Type it: the select accepts free text. The data is open: corrections welcome.',
    cities: 'Offer whole cities (Yaoundé, Douala, …)',
    languages: 'Languages',
    nav: { demo: 'Demo', tutorial: 'Tutorial', support: 'Support' } as Record<Page, string>,
    supportLink: 'Support the project',
  },
  fr: {
    tagline: 'Listes déroulantes en cascade, avec recherche et bilingues, pour le découpage administratif du Cameroun.',
    try: 'Essayer',
    depth: 'Profondeur',
    native: 'Listes natives',
    theme: 'Mode sombre',
    value: 'Valeur',
    address: 'Adresse',
    none: 'Aucune sélection',
    search: 'Tout rechercher',
    searchPh: 'Essayez « bastos », « ngaoundere 2 » ou « pete-bandjoun »',
    install: 'Installation',
    usage: 'Utilisation',
    stats: 'Dans les données',
    levels: { region: 'Régions', division: 'Départements', subdivision: 'Arrondissements', locality: 'Localités' } as Record<Level, string>,
    note: 'Chaque arrondissement a ses villes, quartiers et villages du recensement de 2005. Un quartier manque ? Saisissez-le : la liste accepte le texte libre. Les données sont ouvertes : corrections bienvenues.',
    cities: 'Proposer les villes entières (Yaoundé, Douala, …)',
    languages: 'Langues',
    nav: { demo: 'Démo', tutorial: 'Tutoriel', support: 'Soutenir' } as Record<Page, string>,
    supportLink: 'Soutenir le projet',
  },
};

const LEVEL_TAG: Record<Lang, Record<Level, string>> = {
  en: { region: 'Region', division: 'Division', subdivision: 'Subdivision', locality: 'Locality' },
  fr: { region: 'Région', division: 'Département', subdivision: 'Arrondissement', locality: 'Localité' },
};

const CODE = `import { useState } from 'react';
import { CameroonCascade } from 'react-cameroon-regions';
import 'react-cameroon-regions/theme.css'; // optional

export function AddressForm() {
  const [value, setValue] = useState();
  return <CameroonCascade lang="fr" value={value} onChange={setValue} />;
}`;

export function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [dark, setDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const [native, setNative] = useState(false);
  const [cities, setCities] = useState(true);
  const [depth, setDepth] = useState<Level>('locality');
  const [value, setValue] = useState<CascadeValue>(EMPTY_CASCADE);
  const [query, setQuery] = useState('');
  const results = useCameroonSearch(query, { lang, limit: 8 });
  const t = T[lang];
  const { page } = useRoute();

  useEffect(() => {
    document.documentElement.dataset.crsTheme = dark ? 'dark' : 'light';
    document.documentElement.lang = lang;
  }, [dark, lang]);

  const deepest = value.localityId ?? value.subdivisionId ?? value.divisionId ?? value.regionId;

  return (
    <CameroonRegionsProvider lang={lang}>
      <div className="flagbar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <main className="page">
        <header className="hero">
          <div>
            <h1>react-cameroon-regions</h1>
            <p>{t.tagline}</p>
          </div>
          <div className="lang" role="group" aria-label="Language">
            {(['en', 'fr'] as Lang[]).map((l) => (
              <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <nav className="tabs" aria-label="Pages">
          {(['demo', 'tutorial', 'support'] as Page[]).map((p) => (
            <a key={p} href={p === 'demo' ? '#/' : `#/${p}`} aria-current={page === p ? 'page' : undefined}>
              {t.nav[p]}
            </a>
          ))}
        </nav>

        {page === 'tutorial' && <TutorialPage lang={lang} />}
        {page === 'support' && <SupportPage lang={lang} />}
        {page === 'demo' && (
        <>
        <SupportBanner lang={lang} />

        <section className="card">
          <div className="card-head">
            <h2>{t.try}</h2>
            <div className="controls">
              <label>
                {t.depth}{' '}
                <select value={depth} onChange={(e) => setDepth(e.target.value as Level)}>
                  {(['region', 'division', 'subdivision', 'locality'] as Level[]).map((l) => (
                    <option key={l} value={l}>
                      {LEVEL_TAG[lang][l]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input type="checkbox" checked={native} onChange={(e) => setNative(e.target.checked)} /> {t.native}
              </label>
              <label>
                <input type="checkbox" checked={cities} onChange={(e) => setCities(e.target.checked)} /> {t.cities}
              </label>
              <label>
                <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> {t.theme}
              </label>
            </div>
          </div>
          <CameroonCascade
            value={value}
            onChange={setValue}
            depth={depth}
            searchable={!native}
            includeCities={cities}
            allowCustomLocality
          />
          <div className="out">
            <div>
              <h3>{t.address}</h3>
              <p className="address">
                {deepest
                  ? [value.customLocality, formatAddress(deepest, lang)].filter(Boolean).join(', ')
                  : t.none}
              </p>
            </div>
            <div>
              <h3>{t.value}</h3>
              <pre>{JSON.stringify(value, null, 2)}</pre>
            </div>
          </div>
        </section>

        <section className="card">
          <h2>{t.search}</h2>
          <input className="search" type="search" value={query} placeholder={t.searchPh} onChange={(e) => setQuery(e.target.value)} />
          {results.length > 0 && (
            <ul className="results">
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => {
                      setDepth('locality');
                      setValue({
                        regionId: r.id.slice(0, 5),
                        divisionId: r.level === 'region' ? null : r.id.slice(0, 8),
                        subdivisionId: r.level === 'subdivision' || r.level === 'locality' ? r.id.slice(0, 11) : null,
                        localityId: r.level === 'locality' ? r.id : null,
                      });
                    }}
                  >
                    <span className={`tag tag-${r.level}`}>{LEVEL_TAG[lang][r.level]}</span>
                    <strong>{r.name}</strong>
                    <span className="path">{r.path.join(' › ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <LanguageDemo lang={lang} native={native} />

        <section className="grid">
          <div className="card">
            <h2>{t.install}</h2>
            <pre>npm install react-cameroon-regions</pre>
            <h2>{t.usage}</h2>
            <pre>{CODE}</pre>
          </div>
          <div className="card">
            <h2>{t.stats}</h2>
            <ul className="stats">
              {(Object.keys(t.levels) as Level[]).map((l) => (
                <li key={l}>
                  <strong>{meta.counts[`${l === 'locality' ? 'localitie' : l}s` as 'regions'].toLocaleString(lang)}</strong>
                  <span>{t.levels[l]}</span>
                </li>
              ))}
              <li>
                <strong>{(meta.counts.languages ?? 0).toLocaleString(lang)}</strong>
                <span>{t.languages}</span>
              </li>
            </ul>
            <p className="note">{t.note}</p>
          </div>
        </section>
        </>
        )}

        <footer>
          MIT · Data: OCHA COD-AB Cameroon (CC BY-IGO 3.0), BUCREP RGPH 2005; languages: Glottolog (CC BY 4.0), ISO 639-3 (SIL), Unicode CLDR, Wikidata · v{meta.dataVersion} ({meta.updated}) ·{' '}
          <a href="https://github.com/unique237/react-cameroon-regions" target="_blank" rel="noreferrer">
            GitHub
          </a>{' '}
          · <a href="#/support">{t.supportLink}</a>
        </footer>
      </main>
    </CameroonRegionsProvider>
  );
}
