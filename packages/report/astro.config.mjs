import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://gateia.co',
  integrations: [sitemap()],
  devToolbar: { enabled: false },
});
