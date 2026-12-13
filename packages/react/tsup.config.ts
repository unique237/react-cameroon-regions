import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', core: 'src/core.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  tsconfig: 'tsconfig.build.json',
  sourcemap: false,
  clean: true,
  splitting: true,
  treeshake: true,
  target: 'es2019',
  // The data and helpers come from the `cameroon-regions` dependency, which keeps
  // locality data in its own chunk.
  external: ['react', 'react-dom', 'react/jsx-runtime', 'cameroon-regions'],
});
