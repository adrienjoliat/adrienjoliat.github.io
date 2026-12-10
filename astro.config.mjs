import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://adrienjoliat.github.io',
  vite: {
    build: {
      // three.js for the research scene is one ~600 kB chunk (~150 kB gzipped), loaded lazily.
      chunkSizeWarningLimit: 700,
    },
  },
});
