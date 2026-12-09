# Google setup: Search Console, Analytics, Business Profile, quote sheet

Everything Google-related the site is wired for, in the order to do it.
The site never needs code changes for any of this. Each step is an account
setting or an environment variable.

## 1. Google Search Console (get indexed)

0. **Launch switch first:** in Cloudflare Pages → Settings → Variables (Production) set
   `PUBLIC_ALLOW_INDEXING` = `true` and redeploy. Until then every page carries `noindex`.
1. Go to <https://search.google.com/search-console> → **Add property** → **Domain** → `andersondetail.com`.
2. Google shows a `google-site-verification=…` **TXT record**. Add it in Cloudflare → DNS → Records
   (Type `TXT`, Name `@`). Verify. *(Domain verification covers www + every subdomain; prefer it.)*
   - Alternative: choose **URL prefix**, pick **HTML tag**, copy only the `content="…"` token into the
     Cloudflare Pages env var `PUBLIC_GOOGLE_SITE_VERIFICATION`, redeploy, verify.
3. **Sitemaps** → submit `https://andersondetail.com/sitemap-index.xml`.
4. **URL Inspection** → paste the homepage URL → **Request indexing**. Repeat for `/services`, `/book` and `/quote`.
5. After deploy, validate structured data at <https://search.google.com/test/rich-results>
   (expect: LocalBusiness/AutoWash, FAQ, Breadcrumbs, Service).

## 2. Google Analytics 4 (measure leads + bookings)

1. <https://analytics.google.com> → Admin → **Create property** “Anderson Auto Detailing” → Web stream
   for `https://andersondetail.com`.
2. Copy the **Measurement ID** (`G-XXXXXXXXXX`) into the Cloudflare Pages env var `PUBLIC_GA_ID`, redeploy.
3. Admin → Events → mark these as **Key events** (conversions) once they show up:

   | Event            | Fires when                                         |
   | ---------------- | -------------------------------------------------- |
   | `begin_booking`  | Any link to Square’s booking site clicked          |
   | `generate_lead`  | Photo quote sent (has `value` when a package was picked) |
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
   `utm_source=google&utm_campaign=gbp`, so every quote request from the profile is labeled
   “google / organic / gbp” in the quote email and sheet.
4. **Booking / Appointment link:** `https://andersondetail.com/book?utm_source=google&utm_medium=organic&utm_campaign=gbp-book`
   (one tap to Square, and GA4 records the visit as coming from the profile).
   - *Reserve with Google* (Square’s own “Book” button on Google) is an option too, but Square
     can’t take deposits or no-show fees on bookings made there, and Google only allows it for a
     business with its own physical location. Stick with the appointment link unless that changes.
5. **Services:** add the 3 packages + add-ons with prices from `src/data/services.ts`.
6. **Photos:** 10+ real before/after shots, the logo, a cover photo. Add new photos weekly.
7. Once verified: Profile → **Ask for reviews** → copy the short link into
   `business.google.reviewUrl`. Then `andersondetail.com/review` redirects there (use it in follow-up texts).
8. Copy the Maps share link into `business.google.mapsUrl` (adds it to the site’s structured data).

## 4. Photo quotes → Google Sheet (lead tracking)

Every photo quote request can be appended to a Google Sheet with its lead source. Share it
with Anderson as **view-only**. (Bookings themselves live in Square: see §5.)

1. Create a Google Sheet “Anderson — Jobs”. Extensions → **Apps Script**, paste:

   ```js
   const TOKEN = 'paste-a-long-random-string-here';

   function doPost(e) {
     if (e.parameter.token !== TOKEN) return out({ ok: false });
     const data = JSON.parse(e.postData.contents);
     const ss = SpreadsheetApp.getActiveSpreadsheet();
     const tab = data.sheet || 'Quotes'; // mobile waitlist signups send sheet: 'Waitlist'
     delete data.sheet;
     const sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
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
4. Add your own columns to the right (Quoted $, Booked?, Collected $, …) for monthly reporting.

## 5. Google Calendar (via Square)

Square Appointments keeps the real calendar. Its two-way **Google Calendar sync**
(import, export, or both) is part of Square Appointments **Plus / Premium**. Turn it on in
Square so bookings land on Anderson’s Google Calendar and personal events block booking times.
On the free plan, Anderson works from the Square app’s calendar instead.
