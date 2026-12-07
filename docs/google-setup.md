# Google setup: Search Console, Analytics, Business Profile, booking sheet

Everything Google-related the site is wired for, in the order to do it.
The site never needs code changes for any of this. Each step is an account
setting or an environment variable.

## 1. Google Search Console (get indexed)

1. Go to <https://search.google.com/search-console> → **Add property** → **Domain** → `andersondetail.com`.
2. Google shows a `google-site-verification=…` **TXT record**. Add it in Cloudflare → DNS → Records
   (Type `TXT`, Name `@`). Verify. *(Domain verification covers www + every subdomain; prefer it.)*
   - Alternative: choose **URL prefix**, pick **HTML tag**, copy only the `content="…"` token into the
     Cloudflare Pages env var `PUBLIC_GOOGLE_SITE_VERIFICATION`, redeploy, verify.
3. **Sitemaps** → submit `https://andersondetail.com/sitemap-index.xml`.
4. **URL Inspection** → paste the homepage URL → **Request indexing**. Repeat for `/services` and `/book`.
5. After deploy, validate structured data at <https://search.google.com/test/rich-results>
   (expect: LocalBusiness/AutoWash, FAQ, Breadcrumbs, Service).

## 2. Google Analytics 4 (measure bookings)

1. <https://analytics.google.com> → Admin → **Create property** “Anderson Auto Detailing” → Web stream
   for `https://andersondetail.com`.
2. Copy the **Measurement ID** (`G-XXXXXXXXXX`) into the Cloudflare Pages env var `PUBLIC_GA_ID`, redeploy.
3. Admin → Events → mark these as **Key events** (conversions) once they show up:

   | Event            | Fires when                                         |
   | ---------------- | -------------------------------------------------- |
   | `generate_lead`  | Booking form submitted successfully (has `value`)  |
   | `deposit_click`  | “Pay deposit” button clicked                       |
   | `deposit_paid`   | Customer returns from Stripe to `/thanks?paid=1`   |
   | `click_to_call`  | Any phone link tapped                              |
   | `click_to_text`  | Any “Text us” link tapped                          |

4. Link GA4 to Search Console (Admin → Product links) to see search queries next to bookings.

## 3. Google Business Profile (the big one for local)

1. <https://business.google.com> → claim/create **Anderson Auto Detailing**.
   - Category: **Car detailing service** (primary). Secondary: *Car wash*, *Auto restoration service*.
   - **Service-area business:** if customers don't visit a public location, *hide the address*
     and add service areas (Ogden, North Ogden, South Ogden, Roy, Layton, …). If there's a real
     drop-off address, show it and put the same address in `src/data/business.ts`.
2. **Name, phone, hours must match `src/data/business.ts` exactly** (NAP consistency).
3. **Website:** `https://andersondetail.com/gbp`. That short link redirects to the homepage tagged
   `utm_source=google&utm_campaign=gbp`, so every booking from the profile is labeled
   “google / organic / gbp” in the booking email and sheet.
4. **Booking / Appointment link:** `https://andersondetail.com/book?utm_source=google&utm_medium=organic&utm_campaign=gbp-book`
5. **Services:** add the 3 packages + add-ons with prices from `src/data/services.ts`.
6. **Photos:** 10+ real before/after shots, the logo, a cover photo. Add new photos weekly.
7. Once verified: Profile → **Ask for reviews** → copy the short link into
   `business.google.reviewUrl`. Then `andersondetail.com/review` redirects there (use it in follow-up texts).
8. Copy the Maps share link into `business.google.mapsUrl` (adds it to the site’s structured data).

## 4. Booking → Google Sheet (job tracking)

Every booking can be appended to a Google Sheet with its lead source. Share it with
Anderson as **view-only**.

1. Create a Google Sheet “Anderson — Jobs”. Extensions → **Apps Script**, paste:

   ```js
   const TOKEN = 'paste-a-long-random-string-here';

   function doPost(e) {
     if (e.parameter.token !== TOKEN) return out({ ok: false });
     const data = JSON.parse(e.postData.contents);
     const ss = SpreadsheetApp.getActiveSpreadsheet();
     const sh = ss.getSheetByName('Bookings') || ss.insertSheet('Bookings');
     const headers = sh.getLastRow() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
     for (const key of Object.keys(data)) {
       if (!headers.includes(key)) {
         headers.push(key);
         sh.getRange(1, headers.length).setValue(key).setFontWeight('bold');
       }
     }
     sh.appendRow(headers.map((h) => (h in data ? data[h] : '')));
     return out({ ok: true });
   }

   function out(obj) {
     return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
   }
   ```

2. **Deploy → New deployment → Web app**. Execute as *Me*, access *Anyone*. Copy the URL.
3. In Cloudflare Pages set secret `LEADS_WEBHOOK_URL` = `<that URL>?token=<your TOKEN>`.
4. Add your own columns to the right (Status, Completed date, Collected $, …) for monthly reporting.

## 5. Google Calendar

Booking requests arrive by email + sheet today, and Anderson confirms the time by text.
Real-time availability synced to his Google Calendar is the next build:
the `/api/book` function can read free/busy and create the event directly once we have
calendar access.
