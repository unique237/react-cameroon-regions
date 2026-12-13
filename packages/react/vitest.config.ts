import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  // Test against the core *source*, so no build of packages/core is needed.
  resolve: {
    alias: { 'cameroon-regions': fileURLToPath(new URL('../core/src/index.ts', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
  },
});
