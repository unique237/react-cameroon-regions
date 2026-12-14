// Merge localities extracted from the BUCREP 2005 PDF (see extract_bucrep_pdf.py) into data/localities.json.
//
//   node data/scripts/import_bucrep_localities.mjs <extracted.json> [more.json …] [--dry-run]
//
// - Each PDF arrondissement is matched to a subdivision P-code by name (and aliases) within its department.
//   Unmatched ones are reported and skipped; add them to OVERRIDES below.
// - Names are converted from UPPER CASE with the same title-case rules as the v1 data.
// - Ids are permanent: a name already present in the subdivision (compared without accents, case or
//   punctuation) keeps its id and name; only its missing `type` is filled in. New names get the next
//   free number, in census order. Running the script twice changes nothing.
// - Group rows ("<town> VILLE", "<x> RURAL", "CANTON DE …", "LAMIDAT DE …", "GROUPEMENT …", chiefdoms)
//   become localities too: type "town" for VILLE groups, "area" for the others. Rows under a VILLE group
//   are "quarter"s, other rows "village"s. The commune rows (the arrondissement itself) are skipped.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(readFileSync(join(dataDir, name), 'utf8'));
const write = (name, value) => writeFileSync(join(dataDir, name), JSON.stringify(value, null, 2) + '\n');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const inputs = args.filter((a) => a !== '--dry-run');
if (!inputs.length) {
  console.error('usage: node data/scripts/import_bucrep_localities.mjs <extracted.json> [...] [--dry-run]');
  process.exit(2);
}

// PDF arrondissement (normalised "department|arrondissement") -> subdivision id, when names differ.
// Key: "<division name>|<arrondissement name>", both normalised as the PDF has them.
const OVERRIDES = {
  // The "6.3. DEPARTEMENT DU MAYO LOUTI" heading (p. 276) is not recognised: its arrondissements follow Faro.
  'faro|figuil': 'CM006003001',
  'faro|guider': 'CM006003002',
  'faro|mayooulo': 'CM006003003',
  // Listed under Nyong-et-Mfoumou in the PDF (p. 88); OCHA COD-AB places Akoéman in Nyong-et-So'o.
  'nyongetmfoumou|akoeman': 'CM002010001',
};

const norm = (s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// --- title case, same rules as build_from_sources.py --------------------------------------------
const ROMAN = /^(?:X{0,3})(?:IX|IV|V?I{0,3})$/;
const SMALL = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'd', 'l', 'of', 'and', 'the', 'au', 'aux', 'sur', 'en']);
function tcWord(w, first) {
  if (!w) return w;
  if (ROMAN.test(w)) return w;
  if (/^\d+[A-Z]?$/.test(w)) return w;
  if (w.length === 1 && /\p{L}/u.test(w)) return w;
  const lw = w.toLowerCase();
  if (!first && SMALL.has(lw)) return lw;
  return lw[0].toUpperCase() + lw.slice(1);
}
function titlecase(s) {
  s = s.trim().replace(/\s+/g, ' ').replace(/\s*-\s*/g, '-').replace(/\s*\/\s*/g, ' / ');
  const tokens = s.split(/([ \-/'’(),.])/);
  const out = [];
  let first = true;
  let prev = '';
  for (const t of tokens) {
    if (t === '' || /^[ \-/'’(),.]$/.test(t)) {
      out.push(t);
      if (t) prev = t;
      continue;
    }
    if ((prev === "'" || prev === '’') && t.toLowerCase() === 's') out.push('s');
    else out.push(tcWord(t, first || '(-/'.includes(prev)));
    first = false;
    prev = t;
  }
  return out.join('');
}
function clean(n) {
  n = n.replace(/(\S)\(/g, '$1 (').replace(/,(\S)/g, ', $1');
  if ((n.match(/\(/g) || []).length > (n.match(/\)/g) || []).length) n += ')';
  n = n.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\bPk\b/g, 'PK');
  return n.replace(/\s+/g, ' ').trim();
}
// Fixes on top of the v1 rules (also applied to existing names; a case change keeps the id):
// a letter after a word-internal apostrophe is lower case (Ka'a, Ako'o, Sa'a), and the French
// elisions d' / l' inside a name are lower case (Campement d'Eleveurs).
const fixCase = (n) =>
  n
    .replace(/(\p{L}{2,})['’](\p{Lu})/gu, (_, a, b) => `${a}'${b.toLowerCase()}`)
    .replace(/(\s)([DL])['’](?=\p{L})/gu, (_, sp, c) => `${sp}${c.toLowerCase()}'`);
// Typos in the PDF: stray backticks, and a full stop after a word (not after initials like "C. F. M. A.").
const fixTypos = (n) => n.replace(/`/g, '').replace(/(\p{L}{2,})\.$/u, '$1');
const displayName = (raw) => accentUnits(fixCase(fixTypos(clean(titlecase(raw)))));

// --- reference data -----------------------------------------------------------------------------
const divisions = read('divisions.json');
const subdivisions = read('subdivisions.json');
const localities = read('localities.json');
const meta = read('meta.json');

// The census often drops accents (NGAOUNDERE). Where a name, or the part after "de"/"d'", is the name of
// a region, division or subdivision (or a division capital), use that official spelling.
const accented = new Map();
for (const u of [...read('regions.json'), ...divisions, ...subdivisions]) {
  for (const n of [u.name.fr, u.capital].filter(Boolean)) {
    for (const v of [n, n.replace(/\s+[IVX]+$/, '')]) if (!accented.has(norm(v))) accented.set(norm(v), v);
  }
}
const plain = (s) => /^[\p{L}\s'’-]+$/u.test(s); // no brackets, slashes or digits to lose
function accentUnits(name) {
  if (plain(name) && accented.has(norm(name))) return accented.get(norm(name));
  return name.replace(/^(.* (?:de|du|des|la) |.* d')(.+)$/, (m, head, tail) =>
    head + (plain(tail) && accented.has(norm(tail)) ? accented.get(norm(tail)) : tail));
}

const unitKeys = (u) => [u.name.fr, u.name.en, ...(u.aliases ?? [])].map(norm);
const stripDept = (t) => t.replace(/^D[EÉ]PARTEMENT\s+(DU |DE LA |DE L'|DES |DE |D')?/i, '');
const stripArr = (t) => t.replace(/^ARRONDI\w*\s*(DU |DE LA |DE L'|DES |DE |D')?/i, '');

function findDivision(title) {
  const k = norm(stripDept(title));
  return divisions.find((d) => unitKeys(d).includes(k));
}
function findSubdivision(division, title) {
  const k = norm(stripArr(title));
  const override = OVERRIDES[`${norm(stripDept(division?.name.fr ?? ''))}|${k}`];
  if (override) return subdivisions.find((s) => s.id === override);
  if (!division) return undefined;
  return subdivisions.find((s) => s.divisionId === division.id && unitKeys(s).includes(k));
}

// "<TOWN> VILLE" / "<TOWN> RURAL": reuse the accented spelling of the subdivision for <TOWN>.
function groupName(raw, sub) {
  const name = displayName(raw);
  const m = name.match(/^(.*?)[\s-](Ville|Rural)$/);
  if (!m) return name;
  const town = sub.name.fr.replace(/\s+(?:[IVX]+)$/, '');
  return norm(m[1]) === norm(town) ? `${town} ${m[2]}` : `${m[1]} ${m[2]}`;
}

// --- merge --------------------------------------------------------------------------------------
const bySub = new Map();
for (const l of localities) {
  if (!bySub.has(l.subdivisionId)) bySub.set(l.subdivisionId, []);
  bySub.get(l.subdivisionId).push(l);
}
let recased = 0;
for (const l of localities) {
  for (const lang of ['en', 'fr']) {
    const fixed = fixCase(fixTypos(l.name[lang]));
    if (fixed !== l.name[lang]) {
      l.name[lang] = fixed;
      recased++;
    }
  }
}
const numberOf = (id) => Number(id.slice(id.lastIndexOf('-') + 1));

const report = new Map();
const unmatched = new Map();
const commune = [];
for (const file of inputs) {
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  for (const row of rows) {
    const division = findDivision(row.department ?? '');
    const sub = findSubdivision(division, row.arrondissement ?? '');
    if (!sub) {
      const key = `${row.department} > ${row.arrondissement}`;
      unmatched.set(key, (unmatched.get(key) ?? 0) + 1);
      continue;
    }
    if (row.kind === 'commune') {
      if (norm(row.name) !== norm(sub.name.fr) && !unitKeys(sub).includes(norm(row.name)))
        commune.push(`${sub.id} ${sub.name.fr}: commune row "${row.name}" (p. ${row.page})`);
      continue;
    }
    const isTownGroup = (g) => /[\s-]VILLE$/i.test(g ?? '');
    const name = row.kind === 'group' ? groupName(row.name, sub) : displayName(row.name);
    const type = row.kind === 'group' ? (isTownGroup(row.name) ? 'town' : 'area') : isTownGroup(row.group) ? 'quarter' : 'village';
    if (!norm(name)) continue;

    const list = bySub.get(sub.id) ?? [];
    bySub.set(sub.id, list);
    const stats = report.get(sub.id) ?? { name: sub.name.fr, before: list.length, added: 0, typed: 0 };
    report.set(sub.id, stats);

    const existing = list.find((l) => norm(l.name.fr) === norm(name) || (l.aliases ?? []).some((a) => norm(a) === norm(name)));
    if (existing) {
      // A village named like its group (e.g. group BEKA GOTTO, village BEKA GOTTO): the place wins.
      if (!existing.type || (existing.type === 'area' && type !== 'area' && type !== 'town')) {
        if (existing.type !== type) stats.typed++;
        existing.type = type;
      }
      continue;
    }
    const next = list.reduce((max, l) => Math.max(max, numberOf(l.id)), 0) + 1;
    list.push({
      id: `${sub.id}-${String(next).padStart(3, '0')}`,
      subdivisionId: sub.id,
      name: { en: name, fr: name },
      type,
    });
    stats.added++;
  }
}

const merged = [...bySub.values()]
  .flat()
  .sort((a, b) => a.subdivisionId.localeCompare(b.subdivisionId) || numberOf(a.id) - numberOf(b.id));

let added = 0;
for (const [id, s] of report) {
  added += s.added;
  console.log(`${id} ${s.name.padEnd(18)} ${String(s.before).padStart(4)} existing  +${s.added} new  ${s.typed} typed`);
}
for (const c of commune) console.log('note:', c);
for (const [k, n] of unmatched) console.log(`UNMATCHED (${n} rows): ${k}`);
console.log(`\n${recased} existing names re-cased (apostrophes); ${report.size} subdivisions, ${added} new localities, total ${localities.length} -> ${merged.length}`);

if (!dryRun) {
  write('localities.json', merged);
  meta.counts.localities = merged.length;
  write('meta.json', meta);
  console.log('wrote data/localities.json and data/meta.json counts');
}
if (unmatched.size) process.exitCode = 1;
