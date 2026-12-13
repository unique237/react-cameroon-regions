import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', 'locality-data': 'src/generated/localities.ts' },
  format: ['esm', 'cjs'],
  dts: { entry: { index: 'src/index.ts' } },
  sourcemap: false,
  clean: true,
  // Code splitting keeps locality data in its own chunk, so apps that never
  // use localities do not download it (with an ESM-aware bundler).
  splitting: true,
  treeshake: true,
  target: 'es2019',
});
