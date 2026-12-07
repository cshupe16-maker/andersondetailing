# Launch checklist — andersondetail.com

Run `npm run check:launch` at any time to see which placeholders are left.

## A. Get from Anderson (content)

- [ ] Real business **phone** (must accept texts, or set `acceptsTexts: false`)
- [ ] **Hours** and booking **time windows**
- [ ] Mobile **and** drop-off? If drop-off, where? (public address → shown on Google + site)
- [ ] Confirm **service-area** cities / any travel fee
- [ ] Confirm deposits ($25 / $50 / $75) and the Booking & Deposit Policy wording
- [ ] **Logo** file (SVG or high-res PNG) → replace `src/components/Logo.astro`, then `node scripts/make-assets.mjs`
- [ ] 10–30 **photos** from Instagram → `src/assets/gallery/` (see naming tips in `src/lib/gallery.ts`;
      `*-before.jpg` + `*-after.jpg` pairs become drag sliders)
- [ ] Owner name + short **story** + a photo for `/about`
- [ ] Real **Google reviews** (copy into `src/data/reviews.ts`; the section stays hidden until then)
- [ ] Legal name / LLC (for the privacy policy)
- [ ] Have someone review `/privacy` and `/terms` (drafts, not legal advice)

## B. Hosting (Cloudflare Pages: free, fast, runs the booking API)

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** →
   `cshupe16-maker/andersondetailing`.
   - Build command `npm run build` · Output `dist` · Env var `NODE_VERSION=22`
2. **Custom domain:** add `andersondetail.com` *and* `www.andersondetail.com`.
   - Domain registered at Cloudflare → automatic. Elsewhere → switch the registrar’s nameservers to Cloudflare first.
   - Redirect `www` → apex: Rules → Redirect Rules → `www.andersondetail.com/*` → `https://andersondetail.com/${1}` (301).
3. **Email:** Cloudflare → Email → **Email Routing** → `hello@andersondetail.com` → owner’s Gmail (free).
4. **Booking emails:** create a free <https://resend.com> account → add domain `andersondetail.com`
   → add its DNS records in Cloudflare → create an API key. Then in Pages → Settings → Variables and Secrets:
   - `RESEND_API_KEY` (secret), `BOOKING_TO_EMAIL` (owner’s email), `BOOKING_FROM_EMAIL` =
     `Anderson Auto Detailing <bookings@andersondetail.com>`
   - `LEADS_WEBHOOK_URL` (secret): see `docs/google-setup.md` §4
5. *(Optional)* Turnstile spam protection: Cloudflare → Turnstile → add site → set
   `PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`.
6. Redeploy, then **send a real test booking** and check: owner email + photos, customer email, sheet row.

## C. Deposits

1. Stripe (or Square) → **Payment Links**: one per package ($25 Express, $50 Full, $75 Showroom).
2. Stripe: *After payment* → **Don’t show confirmation page → redirect** to `https://andersondetail.com/thanks?paid=1`.
3. Paste the three links into `depositLinks` in `src/data/business.ts`. The booking flow then sends customers
   straight to the right one, with their email prefilled and the booking ID attached (`client_reference_id`).

## D. Google

Follow `docs/google-setup.md`: Search Console → Analytics → Business Profile → job sheet.

## E. After launch

- [ ] Instagram bio link → `andersondetail.com/ig` (tags visits as `instagram / social / bio`)
- [ ] Google Business Profile website → `andersondetail.com/gbp`
- [ ] Lighthouse check on mobile (target 95+ across the board)
- [ ] SMS follow-ups: register A2P 10DLC with the texting provider. The privacy policy,
      SMS terms (`/terms#sms`) and opt-in checkbox the carriers require are already live.
