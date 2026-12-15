import { useState, type ReactNode } from 'react';
import {
  CameroonCascade,
  DivisionSelect,
  EMPTY_CASCADE,
  LanguageSelect,
  RegionSelect,
  type CascadeValue,
  type Lang,
} from 'react-cameroon-regions';

type Text = { en: ReactNode; fr: ReactNode };

interface Step {
  title: { en: string; fr: string };
  body: Text;
  code: string;
  preview?: () => ReactNode;
}

function CascadePreview() {
  const [value, setValue] = useState<CascadeValue>(EMPTY_CASCADE);
  return (
    <>
      <CameroonCascade value={value} onChange={setValue} depth="subdivision" />
      <pre className="preview-out">{JSON.stringify(value)}</pre>
    </>
  );
}

function CityPreview() {
  const [value, setValue] = useState<CascadeValue>({ ...EMPTY_CASCADE, regionId: 'CM002', divisionId: 'CM002007' });
  return (
    <>
      <CameroonCascade value={value} onChange={setValue} includeCities allowCustomLocality />
      <pre className="preview-out">{JSON.stringify(value)}</pre>
    </>
  );
}

function LanguagePreview() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <>
      <LanguageSelect scope="cameroon" value={value} onChange={setValue} display="both" />
      <pre className="preview-out">{JSON.stringify({ language: value })}</pre>
    </>
  );
}

function SelectsPreview() {
  const [regionId, setRegionId] = useState<string | null>(null);
  const [divisionId, setDivisionId] = useState<string | null>(null);
  return (
    <div className="preview-row">
      <RegionSelect
        value={regionId}
        onChange={(id) => {
          setRegionId(id);
          setDivisionId(null);
        }}
      />
      <DivisionSelect regionId={regionId} value={divisionId} onChange={setDivisionId} />
    </div>
  );
}

const STEPS: Step[] = [
  {
    title: { en: 'Install', fr: 'Installer' },
    body: {
      en: 'Add the package to your React app (React 17 or newer). It ships its own TypeScript types.',
      fr: "Ajoutez le paquet à votre application React (React 17 ou plus récent). Les types TypeScript sont inclus.",
    },
    code: 'npm install react-cameroon-regions',
  },
  {
    title: { en: 'Drop in the cascade', fr: 'Ajouter la cascade' },
    body: {
      en: (
        <>
          <code>CameroonCascade</code> wires region › division › subdivision › locality together: choosing a region
          fills the divisions, and so on. <code>onChange</code> receives the four ids. Use <code>depth</code> to stop
          earlier, and <code>lang</code> to switch between English and French.
        </>
      ),
      fr: (
        <>
          <code>CameroonCascade</code> enchaîne région › département › arrondissement › localité : choisir une région
          remplit les départements, etc. <code>onChange</code> reçoit les quatre identifiants. <code>depth</code> permet
          de s'arrêter plus tôt, et <code>lang</code> de passer du français à l'anglais.
        </>
      ),
    },
    code: `import { CameroonCascade } from 'react-cameroon-regions';
import 'react-cameroon-regions/theme.css'; // optional default look

export function AddressPicker() {
  return (
    <CameroonCascade
      lang="fr"
      depth="subdivision"
      onChange={(value) => console.log(value)}
      // { regionId: 'CM002', divisionId: 'CM002007', subdivisionId: 'CM002007001', localityId: null }
    />
  );
}`,
    preview: CascadePreview,
  },
  {
    title: { en: 'Save and restore in a form', fr: 'Enregistrer et recharger dans un formulaire' },
    body: {
      en: (
        <>
          Store only the deepest id in your database. <code>getCascadeValue(id)</code> rebuilds the whole selection when
          you edit the record again, and <code>formatAddress(id)</code> turns it into readable text. Ids are official
          P-codes and never change.
        </>
      ),
      fr: (
        <>
          N'enregistrez que l'identifiant le plus précis. <code>getCascadeValue(id)</code> reconstruit toute la sélection
          quand on modifie la fiche, et <code>formatAddress(id)</code> la transforme en texte lisible. Les identifiants
          sont les P-codes officiels et ne changent jamais.
        </>
      ),
    },
    code: `import { useState } from 'react';
import { CameroonCascade, formatAddress, getCascadeValue } from 'react-cameroon-regions';

export function ProfileForm({ savedId, onSave }: { savedId?: string; onSave: (id: string) => void }) {
  const [value, setValue] = useState(() => getCascadeValue(savedId));
  const deepest = value.localityId ?? value.subdivisionId ?? value.divisionId ?? value.regionId;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (deepest) onSave(deepest); }}>
      <CameroonCascade value={value} onChange={setValue} required />
      {deepest && <p>{formatAddress(deepest, 'fr')}</p>}  {/* "Bastos, Yaoundé I, Mfoundi, Centre" */}
      <button type="submit">Save</button>
    </form>
  );
}`,
  },
  {
    title: { en: 'Whole cities and missing places', fr: 'Villes entières et lieux manquants' },
    body: {
      en: (
        <>
          Many people know their quarter but not their arrondissement number. <code>includeCities</code> adds{' '}
          <em>Yaoundé (whole city)</em> before Yaoundé I–VII (and Douala, Bafoussam, … 14 cities): pick it, type the
          quarter, and the real subdivision is filled in. If a place is not listed, <code>allowCustomLocality</code> lets
          people type it; it comes back as <code>customLocality</code>, no extra code needed.
        </>
      ),
      fr: (
        <>
          Beaucoup de gens connaissent leur quartier mais pas le numéro de leur arrondissement.{' '}
          <code>includeCities</code> ajoute <em>Yaoundé (toute la ville)</em> avant Yaoundé I–VII (ainsi que Douala,
          Bafoussam, … 14 villes) : choisissez-la, tapez le quartier, et le bon arrondissement est rempli. Si un lieu
          n'est pas répertorié, <code>allowCustomLocality</code> permet de le saisir ; il revient dans{' '}
          <code>customLocality</code>, sans code en plus.
        </>
      ),
    },
    code: `<CameroonCascade
  value={value}
  onChange={setValue}
  includeCities        // "Yaoundé (whole city)" → Bastos → subdivisionId: Yaoundé I
  allowCustomLocality  // not listed? value.customLocality = "what they typed"
/>`,
    preview: CityPreview,
  },
  {
    title: { en: 'A language dropdown', fr: 'Une liste de langues' },
    body: {
      en: (
        <>
          <code>LanguageSelect</code> lists about 600 languages in alphabetical order: every language of Cameroon
          (Ewondo, Bulu, Duala, Basaa, Ghomálá', Fulfulde, …), the widely spoken African languages and the world
          languages. Narrow it with <code>scope</code> (<code>"cameroon"</code>, <code>"africa"</code>,{' '}
          <code>"world"</code>) or <code>country</code>. It returns the ISO 639-3 code (<code>"ewo"</code>), the
          standard way to store a language.
        </>
      ),
      fr: (
        <>
          <code>LanguageSelect</code> propose environ 600 langues par ordre alphabétique : toutes les langues du
          Cameroun (éwondo, boulou, douala, bassa, ghomálá', fulfulde, …), les langues africaines les plus parlées et
          les langues du monde. Limitez-la avec <code>scope</code> (<code>"cameroon"</code>, <code>"africa"</code>,{' '}
          <code>"world"</code>) ou <code>country</code>. Elle renvoie le code ISO 639-3 (<code>"ewo"</code>), la façon
          standard d'enregistrer une langue.
        </>
      ),
    },
    code: `import { LanguageSelect } from 'react-cameroon-regions';

<LanguageSelect
  scope="cameroon"           // or "africa", "world", ['cameroon', 'world']; default: all
  display="both"             // "Swahili (Kiswahili)"
  preferred={['fra', 'eng']} // shown first
  allowCustom                // a language that is not listed? onChange(null, null, text)
  onChange={(code, language) => save(code)} // "ewo"
/>`,
    preview: LanguagePreview,
  },
  {
    title: { en: 'Use the selects one by one', fr: 'Utiliser les listes séparément' },
    body: {
      en: (
        <>
          Need your own layout? <code>RegionSelect</code>, <code>DivisionSelect</code>, <code>SubdivisionSelect</code> and{' '}
          <code>LocalitySelect</code> work alone. Give each child its parent id: <code>null</code> keeps it disabled
          until the parent is chosen, <code>undefined</code> lists everything.
        </>
      ),
      fr: (
        <>
          Besoin de votre propre mise en page ? <code>RegionSelect</code>, <code>DivisionSelect</code>,{' '}
          <code>SubdivisionSelect</code> et <code>LocalitySelect</code> s'utilisent seuls. Passez à chaque liste
          l'identifiant de son parent : <code>null</code> la garde désactivée tant que le parent n'est pas choisi,{' '}
          <code>undefined</code> affiche tout.
        </>
      ),
    },
    code: `import { useState } from 'react';
import { DivisionSelect, RegionSelect } from 'react-cameroon-regions';

export function RegionAndDivision() {
  const [regionId, setRegionId] = useState<string | null>(null);
  const [divisionId, setDivisionId] = useState<string | null>(null);

  return (
    <>
      <RegionSelect value={regionId} onChange={(id) => { setRegionId(id); setDivisionId(null); }} />
      <DivisionSelect regionId={regionId} value={divisionId} onChange={setDivisionId} />
    </>
  );
}`,
    preview: SelectsPreview,
  },
  {
    title: { en: 'Bring your own UI with hooks', fr: 'Votre propre interface avec les hooks' },
    body: {
      en: (
        <>
          <code>useCascade</code> gives you the lists and setters without any markup, so you can use MUI, react-select,
          Headless UI or plain <code>&lt;select&gt;</code> elements.
        </>
      ),
      fr: (
        <>
          <code>useCascade</code> fournit les listes et les fonctions de sélection sans aucun balisage : utilisez MUI,
          react-select, Headless UI ou de simples <code>&lt;select&gt;</code>.
        </>
      ),
    },
    code: `import { useCascade } from 'react-cameroon-regions';

export function MyPicker() {
  const { value, regions, divisions, setRegion, setDivision } = useCascade({ lang: 'en' });

  return (
    <>
      <select value={value.regionId ?? ''} onChange={(e) => setRegion(e.target.value || null)}>
        <option value="">Region…</option>
        {regions.map((r) => <option key={r.id} value={r.id}>{r.name.en}</option>)}
      </select>
      <select value={value.divisionId ?? ''} disabled={!value.regionId} onChange={(e) => setDivision(e.target.value || null)}>
        <option value="">Division…</option>
        {divisions.map((d) => <option key={d.id} value={d.id}>{d.name.en}</option>)}
      </select>
    </>
  );
}`,
  },
  {
    title: { en: 'Style it', fr: 'Personnaliser le style' },
    body: {
      en: (
        <>
          Without <code>theme.css</code> the components are unstyled, ready for your own CSS (<code>className</code>,{' '}
          <code>classNames</code>, or the <code>crs-*</code> classes). With it, change the look through CSS variables.
          Dark mode follows the system, or force it with <code>data-crs-theme</code>.
        </>
      ),
      fr: (
        <>
          Sans <code>theme.css</code>, les composants n'ont aucun style et accueillent votre CSS (<code>className</code>,{' '}
          <code>classNames</code> ou les classes <code>crs-*</code>). Avec, modifiez l'apparence via des variables CSS.
          Le mode sombre suit le système, ou forcez-le avec <code>data-crs-theme</code>.
        </>
      ),
    },
    code: `:root {
  --crs-accent: #007a5e;   /* selected option, focus ring */
  --crs-radius: 10px;
  --crs-height: 2.75rem;
}

/* <html data-crs-theme="dark"> forces dark mode */`,
  },
  {
    title: { en: 'On the server', fr: 'Côté serveur' },
    body: {
      en: (
        <>
          The same data and helpers work without React in <code>cameroon-regions</code> (Node, workers, edge). For a
          ready-made REST API, mount the <code>express-cameroon-regions</code> router.
        </>
      ),
      fr: (
        <>
          Les mêmes données et fonctions existent sans React dans <code>cameroon-regions</code> (Node, workers, edge).
          Pour une API REST prête à l'emploi, montez le routeur <code>express-cameroon-regions</code>.
        </>
      ),
    },
    code: `import { search, formatAddress } from 'cameroon-regions';

search('bastos')[0].path;              // ['Centre', 'Mfoundi', 'Yaoundé I']
formatAddress('CM002007001', 'fr');    // 'Yaoundé I, Mfoundi, Centre'

// REST API
import express from 'express';
import { cameroonRegions } from 'express-cameroon-regions';

const app = express();
app.use('/api/cameroon', cameroonRegions());
// GET /api/cameroon/regions?lang=fr
// GET /api/cameroon/search?q=yaounde 1`,
  },
];

const T = {
  en: {
    title: 'Tutorial',
    intro: 'From install to a working address form in a few minutes.',
    preview: 'Live preview',
    docs: 'Full documentation on GitHub',
  },
  fr: {
    title: 'Tutoriel',
    intro: "De l'installation à un formulaire d'adresse fonctionnel en quelques minutes.",
    preview: 'Aperçu en direct',
    docs: 'Documentation complète sur GitHub',
  },
};

export function TutorialPage({ lang }: { lang: Lang }) {
  const t = T[lang];
  return (
    <>
      <section className="card">
        <h2>{t.title}</h2>
        <p className="lead">{t.intro}</p>
        <ol className="toc">
          {STEPS.map((s, i) => (
            <li key={i}>
              <a href={`#/tutorial/${i + 1}`}>{s.title[lang]}</a>
            </li>
          ))}
        </ol>
      </section>
      {STEPS.map((s, i) => {
        const Preview = s.preview;
        return (
          <section className="card step" key={i} id={`step-${i + 1}`}>
            <h2>
              <span className="step-num">{i + 1}</span>
              {s.title[lang]}
            </h2>
            <p>{s.body[lang]}</p>
            <pre>{s.code}</pre>
            {Preview && (
              <div className="preview">
                <h3>{t.preview}</h3>
                <Preview />
              </div>
            )}
          </section>
        );
      })}
      <p className="docs-link">
        <a href="https://github.com/unique237/react-cameroon-regions/tree/main/packages/react#readme" target="_blank" rel="noreferrer">
          {t.docs} →
        </a>
      </p>
    </>
  );
}
