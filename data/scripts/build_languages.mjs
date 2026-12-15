// Builds data/languages.json from four public sources downloaded to sources/languages/ (gitignored):
//   iso-639-3.tab, iso-639-3-macrolanguages.tab  SIL International, ISO 639-3 code tables
//     https://iso639-3.sil.org/code_tables/download_tables
//   languages.csv                                 Glottolog CLDF (CC BY 4.0): countries and macroarea
//     https://raw.githubusercontent.com/glottolog/glottolog-cldf/master/cldf/languages.csv
//   wikidata-languages.json                       Wikidata (CC0): labels, native names, speakers
//     SPARQL: every item with P220 (ISO 639-3), with P218, en/fr labels, P1098 and P1705
// plus Unicode CLDR names (en, fr, and each language's own name) through Node's Intl.DisplayNames.
//
// Selection (see data/README.md):
//   world:    every ISO 639-1 language (the usual "world languages" list)
//   cameroon: every living language Glottolog lists for Cameroon, plus the official English and French
//   africa:   living African languages (Glottolog macroarea Africa) with >= 1 million speakers on
//             Wikidata, plus MAJOR_AFRICAN below (widely spoken languages Wikidata has no count for)
//
// Usage: node data/scripts/build_languages.mjs [--dry-run]
// Ids are ISO 639-3 codes and permanent: re-running keeps every existing entry (and any
// hand edit to its name, nativeName or aliases) and only adds new languages.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = (f) => join(root, 'sources', 'languages', f);
const outFile = join(root, 'data', 'languages.json');
const dry = process.argv.includes('--dry-run');

// --- sources -----------------------------------------------------------------------------------
const tab = (f) =>
  readFileSync(src(f), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split('\t'));
const sil = new Map(tab('iso-639-3.tab').map((r) => [r[0], { id: r[0], p1: r[3], scope: r[4], type: r[5], ref: r[6] }]));
const members = new Map();
for (const [m, i, status] of tab('iso-639-3-macrolanguages.tab')) {
  if (status !== 'A') continue;
  if (!members.has(m)) members.set(m, []);
  members.get(m).push(i);
}

function csv(text) {
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { f += '"'; i++; } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const [head, ...rows] = csv(readFileSync(src('languages.csv'), 'utf8'));
const glotto = new Map();
for (const r of rows) {
  const g = Object.fromEntries(head.map((h, i) => [h, r[i]]));
  if (g.Level === 'language' && g.ISO639P3code) glotto.set(g.ISO639P3code, g);
}

const wikidata = new Map(
  JSON.parse(readFileSync(src('wikidata-languages.json'), 'utf8')).results.bindings.map((b) => [
    b.code.value,
    { en: b.enL?.value, fr: b.frL?.value, native: b.native?.value, speakers: Number(b.speakers?.value ?? 0) },
  ]),
);

// Widely spoken African languages, by ISO 639-3 code (macrolanguages included).
const MAJOR_AFRICAN = `
afr amh arq ary arz apd aeb ayl mey shu kab shi tzm rif zgh taq
hau yor ibo ful fub fuv fuc fuf ffm bam dyu mnk emk snk wol srr dyo sus tem men kri vai kpe
aka twi fat ewe fon gaa dag mos gur kbp ada nzi bci
efi ibb tiv idu bin urh ijc igl nup kau knc pcm
sag lin kon kng ktu lua lub swc kmb umb cjk lun
swa kin run lug nyn cgg xog teo ach laj luo kik kam luy kln guz mer mas suk nym hay nyy gog
kde vmw seh ndc tum yao nya bem toi loz sna nde nbl zul xho sot tsn nso ssw tso ven her ndo kua naq
mlg som orm hae tir tig aar sid wal hdy din nus bej fvr zne dje khq ses gya sba
crs mfe kea pov`
  .trim()
  .split(/\s+/);
// Individual languages left out because their macrolanguage, the usual choice, is listed:
// Swahili (swa), Malagasy (mlg), Oromo (orm), Tamashek (tmh), Kongo (kon). Two "Swahili" entries would only confuse users.
const EXCLUDE = ['swh', 'plt', 'gaz', 'taq', 'kng'];
// Names that would clash or that the sources get wrong.
const OVERRIDES = {
  twi: { en: 'Twi', fr: 'Twi' },
  fat: { en: 'Fanti', fr: 'Fanti' },
  bas: { en: 'Basaa' },
  fak: { fr: 'Fang (Cameroun)' },
  fan: { fr: 'Fang (Guinée équatoriale)' },
  szv: { fr: 'Isubu' },
  knc: { fr: 'Kanouri central' },
  kng: { fr: 'Koongo' },
  luw: { fr: 'Luo (Cameroun)' },
  luo: { en: 'Dholuo', fr: 'Dholuo' },
  emk: { en: 'Eastern Maninkakan', fr: 'Maninka oriental' },
  fuc: { en: 'Pulaar', fr: 'Pulaar' },
};
// The official languages of Cameroon belong in the "cameroon" list too.
const CAMEROON_EXTRA = ['eng', 'fra'];

// --- selection ---------------------------------------------------------------------------------
const living = (id) => sil.get(id)?.type === 'L';
const memberRows = (id) => (members.get(id) ?? []).map((m) => glotto.get(m)).filter(Boolean);
const countriesOf = (id) => {
  const rows = glotto.has(id) ? [glotto.get(id)] : memberRows(id);
  return [...new Set(rows.flatMap((g) => (g.Countries ? g.Countries.split(';') : [])))].sort();
};
const isAfrican = (id) => (glotto.has(id) ? [glotto.get(id)] : memberRows(id)).some((g) => g.Macroarea === 'Africa');
const speakers = (id) =>
  Math.max(wikidata.get(id)?.speakers ?? 0, ...(members.get(id) ?? []).map((m) => wikidata.get(m)?.speakers ?? 0));

const scopes = new Map(); // id -> Set
const add = (id, scope) => {
  if (!sil.has(id)) throw new Error(`unknown ISO 639-3 code ${id}`);
  if (!scopes.has(id)) scopes.set(id, new Set());
  scopes.get(id).add(scope);
};
for (const l of sil.values()) if (l.p1) add(l.id, 'world');
for (const [id, g] of glotto) if (living(id) && g.Countries.split(';').includes('CM')) add(id, 'cameroon');
for (const id of CAMEROON_EXTRA) add(id, 'cameroon');
for (const id of sil.keys()) if (living(id) && isAfrican(id) && speakers(id) >= 1e6) add(id, 'africa');
for (const id of MAJOR_AFRICAN) {
  if (!living(id)) console.warn(`skipped ${id}: not a living language in ISO 639-3`);
  else add(id, 'africa');
}
for (const id of EXCLUDE) scopes.delete(id);
// Every Cameroonian language is African, and so is any world language spoken mainly in Africa.
for (const [id, s] of scopes) if (s.has('cameroon') ? !CAMEROON_EXTRA.includes(id) : s.has('world') && isAfrican(id)) s.add('africa');
// A macrolanguage is Cameroonian when one of its members is (Fula through Adamawa Fulfulde, …).
for (const [id, s] of scopes) if ((members.get(id) ?? []).some((m) => scopes.get(m)?.has('cameroon'))) s.add('cameroon');

// --- names -------------------------------------------------------------------------------------
const cldr = (lang) => new Intl.DisplayNames([lang], { type: 'language', fallback: 'none' });
const cldrEn = cldr('en');
const cldrFr = cldr('fr');
const tag = (id) => sil.get(id).p1 || id;
const fromCldr = (dn, id) => {
  const n = dn.of(tag(id));
  return n && n.toLowerCase() !== tag(id) ? n : undefined;
};
function selfName(id) {
  try {
    const dn = new Intl.DisplayNames([tag(id)], { type: 'language', fallback: 'none' });
    if (dn.resolvedOptions().locale.split('-')[0] !== tag(id)) return undefined;
    const n = dn.of(tag(id));
    return n ? n[0].toLocaleUpperCase(tag(id)) + n.slice(1) : undefined;
  } catch {
    return undefined;
  }
}
const clean = (s) =>
  s
    ?.replace(/ languages?$/i, '')
    .replace(/^langue /i, '')
    .replace(/['’ʼ]/g, "'")
    .trim();
const cap = (s, lang) => (s ? s[0].toLocaleUpperCase(lang) + s.slice(1) : s);
const stripParen = (s) => s.replace(/\s*\([^)]*\)$/, '');
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nonAscii = (s) => s.replace(/[\x00-\x7f]/g, '').length;
// French labels lowercase every word but the first ("Mofu-gudur") and CLDR drops tone marks
// ("Ghomala'"): when the French name is the English one spelled differently, keep the spelling with
// more diacritics (Ghomálá', but Éwondo), and restore capitals of names inside longer labels
// ("Daka samba" → "Daka Samba"; "Kanouri central" stays).
function frCase(fr, en) {
  if (plain(fr) === plain(en)) return nonAscii(en) >= nonAscii(fr) ? en : fr;
  const proper = new Set(en.split(/[\s-]+/).filter((w) => /^\p{Lu}/u.test(w) && !/^(central|standard)$/i.test(w)).map(plain));
  return fr.replace(/(^|[\s-])(\p{Ll})([^\s-]*)/gu, (m, sep, first, rest) => (proper.has(plain(first + rest)) ? sep + first.toUpperCase() + rest : m));
}
const fixCaps = (s) => (s && s.length > 3 && s === s.toUpperCase() && s !== s.toLowerCase() ? s[0] + s.slice(1).toLowerCase() : s);
const COUNTRY_FR = {
  Cameroon: 'Cameroun', Nigeria: 'Nigeria', Chad: 'Tchad', 'Central African Republic': 'Centrafrique',
  'Equatorial Guinea': 'Guinée équatoriale', Gabon: 'Gabon', Congo: 'Congo', Sudan: 'Soudan',
  'South Sudan': 'Soudan du Sud', Ethiopia: 'Éthiopie', Kenya: 'Kenya', Tanzania: 'Tanzanie',
  Uganda: 'Ouganda', Ghana: 'Ghana', Togo: 'Togo', Benin: 'Bénin', Niger: 'Niger', Mali: 'Mali',
  Guinea: 'Guinée', Senegal: 'Sénégal', Zambia: 'Zambie', Malawi: 'Malawi', Mozambique: 'Mozambique',
  Angola: 'Angola', Namibia: 'Namibie', 'South Africa': 'Afrique du Sud', Zimbabwe: 'Zimbabwe',
};
const frParen = (s) => s.replace(/\(([^)]*)\)$/, (_, c) => `(${COUNTRY_FR[c] ?? c})`);

const existing = existsSync(outFile) ? new Map(JSON.parse(readFileSync(outFile, 'utf8')).map((l) => [l.id, l])) : new Map();
const list = [];
for (const [id, s] of scopes) {
  const l = sil.get(id);
  const wd = wikidata.get(id) ?? {};
  // English: the SIL reference name for Cameroonian languages, which keeps their tone marks and
  // apostrophes (Ghomálá', Fe'fe'); elsewhere CLDR when it has one (Punjabi, Nupe), else SIL.
  const en = clean((!(s.has('cameroon') && !l.p1) && fromCldr(cldrEn, id)) || l.ref);
  const fr = frCase(cap(clean(fromCldr(cldrFr, id) ?? (wd.fr && stripParen(wd.fr)) ?? en), 'fr'), en);
  const native = fixCaps(selfName(id) ?? cap(clean(wd.native), tag(id)));
  const g = glotto.get(id);
  const entry = { id };
  if (l.p1) entry.iso6391 = l.p1;
  entry.name = { en, fr };
  if (native) entry.nativeName = native;
  entry.scopes = ['cameroon', 'africa', 'world'].filter((x) => s.has(x));
  const countries = countriesOf(id);
  if (countries.length) entry.countries = countries;
  if (g) entry.glottocode = g.Glottocode;
  entry._alt = [l.ref, fromCldr(cldrEn, id), fromCldr(cldrFr, id), wd.en, wd.fr, g?.Name].filter(Boolean).map(clean);
  list.push(entry);
}

// "Bulu (Cameroon)" → "Bulu", unless another language would get the same name.
for (const lang of ['en', 'fr']) {
  const count = new Map();
  for (const e of list) {
    const k = stripParen(e.name[lang]).toLowerCase();
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  for (const e of list) if (count.get(stripParen(e.name[lang]).toLowerCase()) === 1) e.name[lang] = stripParen(e.name[lang]);
  for (const e of list) if (lang === 'fr' && /\)$/.test(e.name.fr)) e.name.fr = frParen(e.name.fr);
}

for (const e of list) Object.assign(e.name, OVERRIDES[e.id]);

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let added = 0;
const out = list.map((e) => {
  const alt = e._alt;
  delete e._alt;
  const old = existing.get(e.id);
  if (old) {
    // Keep the curated fields of an existing entry; refresh the rest (scopes, countries, codes).
    const { id, iso6391, scopes, countries, glottocode } = e;
    return Object.fromEntries(
      Object.entries({ id, iso6391, name: old.name, nativeName: old.nativeName, scopes, countries, glottocode, aliases: old.aliases })
        .filter(([, v]) => v !== undefined),
    );
  }
  added++;
  const seen = new Set([norm(e.name.en), norm(e.name.fr), e.nativeName && norm(e.nativeName)]);
  const aliases = [];
  for (const a of alt.flatMap((x) => [x, stripParen(x)])) {
    const k = norm(a);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    aliases.push(a);
  }
  if (e.nativeName && norm(e.nativeName) === norm(e.name.en)) delete e.nativeName;
  return aliases.length ? { ...e, aliases } : e;
});
for (const id of existing.keys()) if (!scopes.has(id)) out.push(existing.get(id)); // never drop an id

const c = new Intl.Collator('en', { sensitivity: 'base' });
out.sort((a, b) => c.compare(a.name.en, b.name.en) || a.id.localeCompare(b.id));
const by = (s) => out.filter((l) => l.scopes.includes(s)).length;
console.log(`${out.length} languages (${added} new): cameroon ${by('cameroon')}, africa ${by('africa')}, world ${by('world')}`);
for (const lang of ['en', 'fr']) {
  const seen = new Map();
  for (const l of out) {
    const k = norm(l.name[lang]);
    if (seen.has(k)) console.warn(`duplicate ${lang} name "${l.name[lang]}": ${seen.get(k)} ${l.id}`);
    seen.set(k, l.id);
  }
}
if (!dry) writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n');
