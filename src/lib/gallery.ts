/**
 * Drop photos into src/assets/gallery/ and they appear on the site automatically
 * (resized + converted to WebP/AVIF at build time).
 *
 *  - Name files descriptively: the name sorts the photo into a category and is
 *    the fallback caption. Add a proper caption in src/data/gallery.ts.
 *      2021-f150-full-detail-ogden.jpg  →  "2021 f150 full detail ogden"
 *  - Category comes from words in the name: seat, carpet, cargo, dash, leather…
 *    → Interior; engine, wheel, tire, headlight, trim → Engine, wheels and trim;
 *    anything else → Exterior.
 *  - Before/after sliders: use a matching pair with -before / -after suffixes.
 *      tahoe-seats-before.jpg + tahoe-seats-after.jpg
 *  - Prefix with a number to control order: 01-..., 02-...
 */
import type { ImageMetadata } from 'astro';
import { captions, featured } from '../data/gallery';

const files = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/gallery/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}',
  { eager: true },
);

export type Category = 'exterior' | 'interior' | 'details';

export const categories: { id: Category; label: string }[] = [
  { id: 'exterior', label: 'Exterior' },
  { id: 'interior', label: 'Interior' },
  { id: 'details', label: 'Engine, wheels and trim' },
];

export interface Photo {
  src: ImageMetadata;
  alt: string;
  key: string;
  vehicle: string;
  work?: string;
  category: Category;
}

const INTERIOR = new Set(['interior', 'seat', 'seats', 'carpet', 'cargo', 'mat', 'mats', 'dash', 'leather', 'upholstery', 'headliner', 'console', 'trunk']);
const DETAILS = new Set(['engine', 'wheel', 'wheels', 'tire', 'tires', 'rim', 'rims', 'headlight', 'headlights', 'trim']);

/** "03-audi-r8-before" → "audi-r8" */
const stem = (key: string) => key.replace(/^\d+[-_ ]*/, '').replace(/[-_](before|after)$/i, '');

export function categoryFor(key: string): Category {
  const words = stem(key).toLowerCase().split(/[-_ ]+/);
  if (words.some((w) => DETAILS.has(w))) return 'details';
  if (words.some((w) => INTERIOR.has(w))) return 'interior';
  return 'exterior';
}

const fromName = (key: string) => {
  const s = stem(key).replace(/[-_]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Detailing work';
};

const all: Photo[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, mod]) => {
    const key = path.split('/').pop()!.replace(/\.[^.]+$/, '');
    const c = captions[stem(key)];
    const vehicle = c?.vehicle ?? fromName(key);
    const work = c?.work;
    const alt = work ? `${vehicle}, ${work.charAt(0).toLowerCase()}${work.slice(1)}` : vehicle;
    return { src: mod.default, key, vehicle, work, alt, category: categoryFor(key) };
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

/** Photos in one or more categories: all of the first category, then the next, each in gallery order. */
export const photosIn = (...cats: Category[]) => cats.flatMap((c) => photos.filter((p) => p.category === c));

/** What each package page and card leans on: interiors for Full Detail, engine bays and wheels for Showroom. */
export const packageFocus: Record<string, Category[]> = {
  'express-refresh': ['exterior'],
  'full-detail': ['interior', 'exterior'],
  'showroom-restoration': ['details', 'exterior'],
};

const byStem = (s?: string) => (s ? photos.find((p) => stem(p.key) === s) : undefined);

/** The photo picked for a package in data/gallery.ts, else the first photo in its focus categories. */
export const packagePhoto = (slug: string) =>
  byStem(featured.packages[slug]) ?? photosIn(...(packageFocus[slug] ?? ['exterior']))[0];

/** The photo beside the Services page title. */
export const servicesHeroPhoto = () => byStem(featured.servicesHero) ?? photosIn('exterior')[0];
