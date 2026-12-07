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
| Packages, prices, add-ons, deposits, policy, compare table rows | `src/data/services.ts` |
| FAQ                                          | `src/data/faqs.ts`           |
| Real customer reviews                        | `src/data/reviews.ts`        |
| Photos (auto-optimized)                      | `src/assets/gallery/`; captions and which photo shows on /services in `src/data/gallery.ts` |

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

## Design

The look is a driveway below the Wasatch at first light. The tokens live in `src/styles/global.css`:

- **Neutrals:** an ink ramp. `ink-950` is the page, `ink-900` a card, `ink-800` a raised surface. There are three text roles: `white` is primary, `fog-300` secondary, `fog-400` muted.
- **Accent:** one amber, `#e8a43c`. It goes only on Book buttons, the "Most popular" package and focus rings. Don't add it elsewhere.
- **Type:** Archivo everywhere, at weights 400–500 in sentence case. IBM Plex Mono (the `figure` utility) is only for work-order figures: prices, times and quote numbers on the pricing cards, the quote summary and the thanks page.
- **Hero photo:** `src/assets/hero/wasatch-dawn-truck.png` was generated with Higgsfield. Swap in a real photo of Anderson's work when there's a good one: dark, subject on the right, calm space on the left.

## Pages

`/` · `/services` · `/services/{express-refresh,full-detail,showroom-restoration}` · `/book` · `/quote` · `/thanks` ·
`/gallery` · `/service-area` · `/about` · `/faq` · `/contact` · `/privacy` · `/terms`

Short links (generated into `_redirects` at build): `/schedule` (→ Square), `/review`, `/instagram`, `/ig`, `/gbp`,
`/estimate`, `/booking`, `/pricing`.

## Go live

See [`docs/launch-checklist.md`](docs/launch-checklist.md) and [`docs/google-setup.md`](docs/google-setup.md).
