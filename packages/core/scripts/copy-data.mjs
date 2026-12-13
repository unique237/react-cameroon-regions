// Post-build: ship the raw datasets as dist/data/<name>.json (exported as "cameroon-regions/data/<name>.json").
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, '..', '..', 'data');
const dest = join(root, 'dist', 'data');
mkdirSync(dest, { recursive: true });
const files = readdirSync(src).filter((f) => f.endsWith('.json'));
for (const f of files) copyFileSync(join(src, f), join(dest, f));
console.log(`copied ${files.join(', ')} to dist/data/`);
