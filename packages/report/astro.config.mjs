import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://smallmodelsbenchmark.com',
  integrations: [sitemap()],
  devToolbar: { enabled: false },
});
