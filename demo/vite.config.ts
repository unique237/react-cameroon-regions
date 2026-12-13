import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// The demo imports the package source directly, so `npm run dev` needs no build step.
// BASE_PATH is set by the GitHub Pages workflow to "/<repo-name>/".
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  // The demo searches the whole dataset, so it ships all of it.
  build: { chunkSizeWarningLimit: 700 },
  resolve: {
    alias: [
      {
        find: /^react-cameroon-regions\/theme\.css$/,
        replacement: fileURLToPath(new URL('../packages/react/src/theme.css', import.meta.url)),
      },
      {
        find: /^react-cameroon-regions$/,
        replacement: fileURLToPath(new URL('../packages/react/src/index.ts', import.meta.url)),
      },
      {
        find: /^cameroon-regions$/,
        replacement: fileURLToPath(new URL('../packages/core/src/index.ts', import.meta.url)),
      },
    ],
  },
});
