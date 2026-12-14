// Post-build: ship the raw datasets, minified, as dist/data/<name>.json (exported as "cameroon-regions/data/<name>.json").
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, '..', '..', 'data');
const dest = join(root, 'dist', 'data');
mkdirSync(dest, { recursive: true });
const files = readdirSync(src).filter((f) => f.endsWith('.json'));
// Minified: the indented sources are ~2x larger (localities.json alone is several MB).
for (const f of files) writeFileSync(join(dest, f), JSON.stringify(JSON.parse(readFileSync(join(src, f), 'utf8'))));
console.log(`copied ${files.join(', ')} to dist/data/`);
