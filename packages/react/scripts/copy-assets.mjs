// Post-build steps: copy the theme into dist/, and mark the React entry as a client
// module for React Server Components (Next.js App Router). The /core entry stays server-safe.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
copyFileSync(join(root, 'src', 'theme.css'), join(dist, 'theme.css'));
for (const f of ['index.js', 'index.cjs']) {
  const p = join(dist, f);
  const src = readFileSync(p, 'utf8');
  if (!src.startsWith("'use client'")) writeFileSync(p, "'use client';\n" + src);
}
console.log("copied theme.css to dist/, added 'use client' to the React entry");
