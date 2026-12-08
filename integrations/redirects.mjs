/**
 * Writes Cloudflare Pages `_redirects` at build time from the business config,
 * so short links like andersondetail.com/review always point at the right place.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export default function redirects() {
  return {
    name: 'aad-redirects',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        // Read the TS config through Vite-free regex: keep this dependency-free.
        const { readFile } = await import('node:fs/promises');
        const src = await readFile(new URL('../src/data/business.ts', import.meta.url), 'utf8');
        const pick = (key) => src.match(new RegExp(`${key}:\\s*'([^']*)'`))?.[1] ?? '';

        const rules = [
          ['/booking', '/book', 301],
          // The photo quote tool is gone; send its old links to booking.
          ['/quote', '/book', 301],
          ['/estimate', '/book', 301],
          ['/photo-quote', '/book', 301],
          // Short link for Instagram bio / texts: straight to Square once it's set up.
          ['/schedule', pick('bookingUrl') || '/book', 302],
          ['/pricing', '/services', 301],
          ['/instagram', pick('instagram'), 302],
          ['/review', pick('reviewUrl'), 302],
          ['/reviews', pick('reviewUrl'), 302],
          ['/ig', '/?utm_source=instagram&utm_medium=social&utm_campaign=bio', 302],
          ['/gbp', '/?utm_source=google&utm_medium=organic&utm_campaign=gbp', 302],
        ].filter(([, to]) => Boolean(to));

        const body = rules.map(([from, to, code]) => `${from} ${to} ${code}`).join('\n') + '\n';
        await writeFile(new URL('_redirects', dir), body);
        logger.info(`wrote _redirects (${rules.length} rules) to ${fileURLToPath(dir)}`);
      },
    },
  };
}
