/**
 * Drop photos into src/assets/gallery/ and they appear on the site automatically
 * (resized + converted to WebP/AVIF at build time).
 *
 *  - Name files descriptively: they become the alt text Google reads.
 *      2021-f150-full-detail-ogden.jpg  →  "2021 f150 full detail ogden"
 *  - Before/after sliders: use a matching pair with -before / -after suffixes.
 *      tahoe-seats-before.jpg + tahoe-seats-after.jpg
 *  - Prefix with a number to control order: 01-..., 02-...
 */
import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/gallery/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}',
  { eager: true },
);

export interface Photo {
  src: ImageMetadata;
  alt: string;
  key: string;
}

const toAlt = (key: string) =>
  key
    .replace(/^\d+[-_ ]*/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b(before|after)\b/gi, '')
    .trim();

const all: Photo[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, mod]) => {
    const key = path.split('/').pop()!.replace(/\.[^.]+$/, '');
    return { src: mod.default, alt: toAlt(key) || 'Detailing work by Anderson Auto Detailing', key };
  });

const pairMap = new Map<string, { before?: Photo; after?: Photo }>();
for (const p of all) {
  const m = p.key.match(/^(.*)[-_](before|after)$/i);
  if (!m) continue;
  const entry = pairMap.get(m[1]) ?? {};
  entry[m[2].toLowerCase() as 'before' | 'after'] = p;
  pairMap.set(m[1], entry);
}

export const pairs = [...pairMap.values()].filter(
  (p): p is { before: Photo; after: Photo } => Boolean(p.before && p.after),
);
const paired = new Set(pairs.flatMap((p) => [p.before.key, p.after.key]));
export const photos = all.filter((p) => !paired.has(p.key));
export const hasWork = photos.length > 0 || pairs.length > 0;
