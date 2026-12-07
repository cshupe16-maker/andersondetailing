# andersondetail.com

Website for **Anderson Auto Detailing** (Ogden, UT), built and maintained by Tetherix Studio.
Booking, deposits and the calendar run in **Square Appointments**; the site sends every "Book" button there
and adds a **photo quote** tool for customers who aren't sure what they need.

- **Astro** static site (fast, SEO-first, ~zero JS except the quote form) + **Tailwind CSS v4**
- **Cloudflare Pages** hosting, with a Pages Function for the photo quote API (`functions/api/quote.ts`)
- Google-ready: Search Console, GA4 conversion events, LocalBusiness / Service / FAQ / Breadcrumb
  structured data, sitemap, robots, canonical URLs, Open Graph cards
- Lead-source attribution on every quote request (Google Business Profile, search, Instagram…)
- Every page is `noindex` until `PUBLIC_ALLOW_INDEXING=true` is set at launch

## Edit content

Almost everything lives in three files:

| What                                         | File                         |
| -------------------------------------------- | ---------------------------- |
| Phone, email, hours, service area, hero copy, **Square booking links** | `src/data/business.ts` |
| Packages, prices, add-ons, deposits, policy  | `src/data/services.ts`       |
| FAQ                                          | `src/data/faqs.ts`           |
| Real customer reviews                        | `src/data/reviews.ts`        |
| Photos (auto-optimized)                      | `src/assets/gallery/`        |

`npm run check:launch` lists every placeholder that still needs real info.

## Develop

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # → dist/
```

The quote API only runs on Cloudflare. To test it locally, build, put secrets in `.dev.vars`
(see `.env.example`), then:

```bash
npx wrangler pages dev dist
```

Re-render the social card and icons after a logo or headline change: `node scripts/make-assets.mjs`.

## Pages

`/` · `/services` · `/services/{express-refresh,full-detail,showroom-restoration}` · `/book` · `/quote` · `/thanks` ·
`/gallery` · `/service-area` · `/about` · `/faq` · `/contact` · `/privacy` · `/terms`

Short links (generated into `_redirects` at build): `/schedule` (→ Square), `/review`, `/instagram`, `/ig`, `/gbp`,
`/estimate`, `/booking`, `/pricing`.

## Go live

See [`docs/launch-checklist.md`](docs/launch-checklist.md) and [`docs/google-setup.md`](docs/google-setup.md).
