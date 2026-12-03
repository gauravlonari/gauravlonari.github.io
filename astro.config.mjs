import { defineConfig } from 'astro/config';
export default defineConfig({
  site: 'https://gauravlonari.github.io',
  output: 'static',
  build: { inlineStylesheets: 'always' },
});
