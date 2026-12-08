/**
 * Pre-launch checklist: lists every TODO placeholder and unset Google/booking
 * connection so nothing ships with a fake phone number.
 *   npm run check:launch
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const issues = [];

async function walk(dir) {
  for (const e of await readdir(join(root, dir), { withFileTypes: true })) {
    const rel = join(dir, e.name);
    if (e.isDirectory()) await walk(rel);
    else if (/\.(ts|astro|mjs)$/.test(e.name)) {
      const lines = (await readFile(join(root, rel), 'utf8')).split('\n');
      lines.forEach((l, i) => l.includes('TODO') && !l.includes('marked `TODO') && issues.push(`${rel}:${i + 1}  ${l.trim().replace(/^\/\/\s*|^\*\s*/, '')}`));
    }
  }
}
await walk('src');

const biz = await readFile(join(root, 'src/data/business.ts'), 'utf8');
if (biz.includes('555-01')) issues.push('src/data/business.ts  phone is still the 555 placeholder');
if (/acceptsCalls:\s*true/.test(biz) && /phone:\s*''/.test(biz)) issues.push('src/data/business.ts  acceptsCalls is on but phone is empty (Call buttons stay hidden)');
if (/reviewUrl:\s*''/.test(biz)) issues.push('src/data/business.ts  google.reviewUrl not set (needed for /review short link)');
if (/bookingUrl:\s*''/.test(biz) && /embedSrc:\s*''/.test(biz)) issues.push('src/data/business.ts  square.bookingUrl not set (Book buttons fall back to call/text)');

const gallery = await readdir(join(root, 'src/assets/gallery')).catch(() => []);
if (!gallery.some((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))) issues.push('src/assets/gallery  no photos yet (gallery shows an Instagram link instead)');

const env = (k) => process.env[k] ? 'set' : 'NOT SET (set in Cloudflare Pages)';
console.log('\nBuild-time env:');
console.log(`  PUBLIC_GA_ID                     ${env('PUBLIC_GA_ID')}`);
console.log(`  PUBLIC_GOOGLE_SITE_VERIFICATION  ${env('PUBLIC_GOOGLE_SITE_VERIFICATION')} (skip if verifying by DNS)`);
console.log(`  PUBLIC_TURNSTILE_SITE_KEY        ${env('PUBLIC_TURNSTILE_SITE_KEY')} (optional)`);
console.log(`  PUBLIC_ALLOW_INDEXING            ${process.env.PUBLIC_ALLOW_INDEXING === 'true' ? 'true (search engines allowed)' : 'NOT "true" (every page is noindex until launch)'}`);
console.log('\nRuntime secrets (Cloudflare Pages → Settings → Variables and Secrets):');
console.log('  RESEND_API_KEY, BOOKING_TO_EMAIL, BOOKING_FROM_EMAIL, LEADS_WEBHOOK_URL, TURNSTILE_SECRET_KEY (photo quote tool)');

console.log(`\n${issues.length ? `⚠  ${issues.length} item(s) to confirm before launch:` : '✓ No placeholders left.'}`);
for (const i of issues) console.log('  • ' + i);
console.log('');
