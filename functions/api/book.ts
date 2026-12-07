/**
 * POST /api/book — Cloudflare Pages Function.
 *
 * Receives the booking form, re-checks the price on the server, then:
 *   1. Emails the booking (with photos attached) to Anderson   (Resend)
 *   2. Emails the customer a confirmation                      (Resend)
 *   3. Posts a row to the job-tracking sheet                   (LEADS_WEBHOOK_URL, Google Apps Script)
 *   4. Returns the deposit payment link for the chosen package
 *
 * Environment variables (Cloudflare Pages → Settings → Variables and Secrets):
 *   RESEND_API_KEY        secret   API key from resend.com (domain andersondetail.com verified there)
 *   BOOKING_TO_EMAIL      text     where new bookings go, e.g. owner's Gmail (comma-separate several)
 *   BOOKING_FROM_EMAIL    text     e.g. "Anderson Auto Detailing <bookings@andersondetail.com>"
 *   LEADS_WEBHOOK_URL     secret   Google Apps Script web-app URL (see docs/google-setup.md)
 *   TURNSTILE_SECRET_KEY  secret   optional, Cloudflare Turnstile spam protection
 *
 * At least one of (RESEND_API_KEY + BOOKING_TO_EMAIL) or LEADS_WEBHOOK_URL must
 * be set, otherwise the endpoint refuses bookings so none are silently lost.
 */
import { business } from '../../src/data/business';
import { priceFor, packageBySlug, vehicleSizes, addOns, type VehicleSize } from '../../src/data/services';

interface Env {
  RESEND_API_KEY?: string;
  BOOKING_TO_EMAIL?: string;
  BOOKING_FROM_EMAIL?: string;
  LEADS_WEBHOOK_URL?: string;
  TURNSTILE_SECRET_KEY?: string;
}

interface Ctx {
  request: Request;
  env: Env;
  waitUntil: (p: Promise<unknown>) => void;
}

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 6 * 1024 * 1024;
const MIN_FILL_MS = 2500;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? '').trim().slice(0, max);

function bookingId() {
  const d = new Date();
  const ymd = `${d.getUTCFullYear() % 100}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  const rand = crypto.getRandomValues(new Uint8Array(3));
  const code = Array.from(rand, (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  return `AAD-${ymd}-${code}`;
}

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const prettyDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

async function verifyTurnstile(secret: string, token: string, ip: string | null) {
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = (await res.json()) as { success: boolean };
  return data.success;
}

async function sendEmail(env: Env, payload: Record<string, unknown>) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

export async function onRequestPost({ request, env, waitUntil }: Ctx): Promise<Response> {
  const emailReady = Boolean(env.RESEND_API_KEY && env.BOOKING_TO_EMAIL && env.BOOKING_FROM_EMAIL);
  if (!emailReady && !env.LEADS_WEBHOOK_URL) {
    return json({ ok: false, error: 'Online booking isn’t switched on yet.' }, 503);
  }

  let fd: FormData;
  try {
    fd = await request.formData();
  } catch {
    return json({ ok: false, error: 'We couldn’t read that form submission.' }, 400);
  }

  // ── Spam checks: honeypot, fill time, optional Turnstile ──
  const startedAt = Number(fd.get('started_at') || 0);
  if (str(fd, 'company') || (startedAt && Date.now() - startedAt < MIN_FILL_MS)) {
    return json({ ok: true, id: 'AAD-OK', total: 0 }); // look successful to bots
  }
  if (env.TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(
      env.TURNSTILE_SECRET_KEY,
      str(fd, 'cf-turnstile-response', 4096),
      request.headers.get('CF-Connecting-IP'),
    );
    if (!ok) return json({ ok: false, error: 'Spam check failed. Please refresh and try again.' }, 400);
  }

  // ── Validate ──
  const pkg = packageBySlug(str(fd, 'package'));
  const size = str(fd, 'size') as VehicleSize;
  const sizeInfo = vehicleSizes.find((v) => v.id === size);
  const mode = str(fd, 'mode') === 'dropoff' ? 'dropoff' : 'mobile';
  const name = str(fd, 'name', 80);
  const phone = str(fd, 'phone', 20);
  const email = str(fd, 'email', 120);
  const date = str(fd, 'date', 10);
  const window = str(fd, 'window', 40);
  const address = str(fd, 'address', 160);
  const city = str(fd, 'city', 60);

  const problems: string[] = [];
  if (!pkg) problems.push('package');
  if (!sizeInfo) problems.push('vehicle size');
  if (name.length < 2) problems.push('name');
  if (phone.replace(/\D/g, '').length < 10) problems.push('phone number');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('email');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push('date');
  if (!business.timeWindows.includes(window as (typeof business.timeWindows)[number])) problems.push('time');
  if (mode === 'mobile' && (!address || !city)) problems.push('service address');
  if (str(fd, 'policy') !== 'agreed') problems.push('policy agreement');
  if (problems.length || !pkg || !sizeInfo) {
    return json({ ok: false, error: `Please check your ${problems.join(', ')}.` }, 422);
  }

  const addOnIds = fd.getAll('addons').map(String).filter((id) => addOns.some((a) => a.id === id));
  const price = priceFor({ packageSlug: pkg.slug, size, addOnIds })!;
  const id = bookingId();
  const smsConsent = str(fd, 'sms_consent') === 'yes';
  const vehicle = str(fd, 'vehicle', 80);
  const notes = str(fd, 'notes', 1500);

  let attribution: { first?: Record<string, string> | null; last?: Record<string, string> | null } = {};
  try {
    attribution = JSON.parse(str(fd, 'attribution', 4000) || '{}');
  } catch { /* ignore */ }
  const sourceLabel = (t?: Record<string, string> | null) =>
    t ? [t.source, t.medium, t.campaign].filter(Boolean).join(' / ') : 'unknown';

  // ── Photos ──
  const photos = fd
    .getAll('photos')
    .filter((f): f is File => f instanceof File && f.size > 0 && f.size <= MAX_PHOTO_BYTES && f.type.startsWith('image/'))
    .slice(0, MAX_PHOTOS);
  const attachments = await Promise.all(
    photos.map(async (f, i) => ({
      filename: `${id}-photo-${i + 1}.${f.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'}`,
      content: toBase64(await f.arrayBuffer()),
    })),
  );

  const when = `${prettyDate(date)} · ${window}`;
  const totalLabel = `$${price.total}${price.quotedOnArrival ? ' + pet hair time' : ''}`;
  const location = mode === 'mobile' ? `Mobile — ${address}, ${city}` : 'Drop-off';

  const rows: [string, string][] = [
    ['Booking', id],
    ['Package', `${pkg.name} — $${price.base}`],
    ['Vehicle', `${sizeInfo.name}${vehicle ? ` · ${vehicle}` : ''}`],
    ['Add-ons', price.lines.map((l) => `${l.name} (${l.price === null ? l.label : `$${l.price}`})`).join(', ') || 'None'],
    ['Estimated total', totalLabel],
    ['Deposit', `$${pkg.deposit}`],
    ['Requested', when],
    ['Location', location],
    ['Customer', name],
    ['Phone', phone],
    ['Email', email],
    ['SMS consent', smsConsent ? 'Yes' : 'No'],
    ['Notes', notes || '—'],
    ['Photos', photos.length ? `${photos.length} attached` : 'None'],
    ['Lead source (first visit)', sourceLabel(attribution.first)],
    ['Lead source (latest visit)', sourceLabel(attribution.last)],
  ];

  const table = (r: [string, string][]) =>
    `<table cellpadding="8" style="border-collapse:collapse;font:14px/1.5 -apple-system,Segoe UI,Roboto,sans-serif">${r
      .map(
        ([k, v]) =>
          `<tr><td style="color:#667;border-bottom:1px solid #eee;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="border-bottom:1px solid #eee"><strong>${esc(v)}</strong></td></tr>`,
      )
      .join('')}</table>`;

  // ── Deposit link (Stripe/Square Payment Link per package) ──
  let depositUrl = '';
  const baseLink = business.depositLinks[pkg.slug];
  if (baseLink) {
    const u = new URL(baseLink);
    if (u.hostname.endsWith('stripe.com')) {
      u.searchParams.set('prefilled_email', email);
      u.searchParams.set('client_reference_id', id);
    }
    depositUrl = u.toString();
  }

  // ── Deliver: owner email (must succeed if configured), customer email + sheet (best effort) ──
  try {
    if (emailReady) {
      await sendEmail(env, {
        from: env.BOOKING_FROM_EMAIL,
        to: env.BOOKING_TO_EMAIL!.split(',').map((s) => s.trim()),
        reply_to: email,
        subject: `New booking: ${pkg.name} · ${sizeInfo.short} · ${prettyDate(date)} — ${name}`,
        html: `<h2 style="font-family:sans-serif">New booking request ${esc(id)}</h2>${table(rows)}
          <p style="font:13px sans-serif;color:#667">Booked through andersondetail.com (Tetherix booking system).</p>`,
        attachments,
      });
    }
  } catch (err) {
    console.error('owner email failed', err);
    if (!env.LEADS_WEBHOOK_URL) {
      return json({ ok: false, error: 'We couldn’t send your booking just now.' }, 502);
    }
  }

  const background: Promise<unknown>[] = [];
  if (emailReady) {
    background.push(
      sendEmail(env, {
        from: env.BOOKING_FROM_EMAIL,
        to: [email],
        reply_to: business.email,
        subject: `We got your booking request — ${business.name}`,
        html: `<div style="font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;color:#111">
          <p>Hi ${esc(name.split(' ')[0])},</p>
          <p>Thanks for booking with ${esc(business.name)}! We’ll text or call you shortly to confirm your exact time.</p>
          ${table([
            ['Package', `${pkg.name} (${sizeInfo.name})`],
            ['Requested', when],
            ['Estimated total', totalLabel],
            ['Deposit', `$${pkg.deposit} (credited to your final bill)`],
          ])}
          ${depositUrl ? `<p><a href="${esc(depositUrl)}" style="display:inline-block;background:#12a8f0;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Pay $${pkg.deposit} deposit</a></p>` : ''}
          <p style="font-size:13px;color:#667">Reschedule 24+ hours ahead and your deposit rolls over at no charge. Questions? Reply to this email or call ${esc(business.phone)}.</p>
        </div>`,
      }).catch((err) => console.error('customer email failed', err)),
    );
  }
  if (env.LEADS_WEBHOOK_URL) {
    const row = {
      id,
      createdAt: new Date().toISOString(),
      status: 'Requested',
      package: pkg.name,
      size: sizeInfo.name,
      vehicle,
      addOns: price.lines.map((l) => l.name).join(', '),
      basePrice: price.base,
      estimatedTotal: price.total,
      petHairQuoted: price.quotedOnArrival,
      deposit: pkg.deposit,
      date,
      window,
      mode,
      address: mode === 'mobile' ? `${address}, ${city}` : '',
      name,
      phone,
      email,
      smsConsent,
      notes,
      photoCount: photos.length,
      sourceFirst: sourceLabel(attribution.first),
      sourceLast: sourceLabel(attribution.last),
      landingFirst: attribution.first?.landing ?? '',
      referrerFirst: attribution.first?.referrer ?? '',
      gclid: attribution.last?.gclid ?? attribution.first?.gclid ?? '',
      channel: 'website',
    };
    const post = fetch(env.LEADS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(row),
    }).then(
      (res) => res.ok,
      (err) => (console.error('sheet webhook failed', err), false),
    );
    // If email isn't set up, the sheet is the only record: it must succeed.
    if (emailReady) background.push(post);
    else if (!(await post)) return json({ ok: false, error: 'We couldn’t save your booking just now.' }, 502);
  }
  waitUntil(Promise.all(background));

  return json({
    ok: true,
    id,
    total: price.total,
    totalLabel,
    deposit: pkg.deposit,
    depositUrl,
    packageName: pkg.name,
    sizeName: sizeInfo.name,
    when,
  });
}

export const onRequestGet = () => json({ ok: false, error: 'Method not allowed' }, 405);
