// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import redirects from './integrations/redirects.mjs';

export default defineConfig({
  site: 'https://andersondetail.com',
  // Clean URLs: /services/full-detail (no trailing slash, no .html).
  trailingSlash: 'never',
  build: { format: 'file' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [
    sitemap({
      filter: (page) => !/\/(thanks|404|review)$/.test(page),
    }),
    redirects(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
