/**
 * POST /api/waitlist — Cloudflare Pages Function (mobile detailing waitlist).
 *
 * Uses the same environment variables as /api/quote:
 *   1. Emails Anderson the signup                       (Resend: RESEND_API_KEY, BOOKING_TO_EMAIL, BOOKING_FROM_EMAIL)
 *   2. Emails the customer a short confirmation         (Resend)
 *   3. Posts a row to the "Waitlist" tab of the sheet   (LEADS_WEBHOOK_URL, see docs/google-setup.md §4)
 *
 * At least one of email or the sheet webhook must be set, otherwise the
 * endpoint refuses signups so none are silently lost.
 */
import { business } from '../../src/data/business';

interface Env {
  RESEND_API_KEY?: string;
  BOOKING_TO_EMAIL?: string;
  BOOKING_FROM_EMAIL?: string;
  LEADS_WEBHOOK_URL?: string;
}

interface Ctx {
  request: Request;
  env: Env;
  waitUntil: (p: Promise<unknown>) => void;
}

const MIN_FILL_MS = 2000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? '').trim().slice(0, max);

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
    return json({ ok: false, error: 'The waitlist isn’t switched on yet.' }, 503);
  }

  let fd: FormData;
  try {
    fd = await request.formData();
  } catch {
    return json({ ok: false, error: 'We couldn’t read that form submission.' }, 400);
  }

  // Spam: honeypot + minimum fill time. Look successful to bots.
  const startedAt = Number(fd.get('started_at') || 0);
  if (str(fd, 'company') || (startedAt && Date.now() - startedAt < MIN_FILL_MS)) return json({ ok: true });

  const name = str(fd, 'name', 80);
  const email = str(fd, 'email', 120);
  const city = str(fd, 'city', 60);
  const problems: string[] = [];
  if (name.length < 2) problems.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('email');
  if (city.length < 2) problems.push('city');
  if (problems.length) return json({ ok: false, error: `Please check your ${problems.join(', ')}.` }, 422);

  let attribution: { first?: Record<string, string> | null; last?: Record<string, string> | null } = {};
  try {
    attribution = JSON.parse(str(fd, 'attribution', 4000) || '{}');
  } catch { /* ignore */ }
  const sourceLabel = (t?: Record<string, string> | null) =>
    t ? [t.source, t.medium, t.campaign].filter(Boolean).join(' / ') : 'unknown';

  const createdAt = new Date().toISOString();

  try {
    if (emailReady) {
      await sendEmail(env, {
        from: env.BOOKING_FROM_EMAIL,
        to: env.BOOKING_TO_EMAIL!.split(',').map((s) => s.trim()),
        reply_to: email,
        subject: `Mobile waitlist: ${name} (${city})`,
        html: `<p style="font:15px/1.6 sans-serif">New mobile detailing waitlist signup:<br/>
          <strong>${esc(name)}</strong> · ${esc(email)} · ${esc(city)}<br/>
          Lead source: ${esc(sourceLabel(attribution.first))}</p>`,
      });
    }
  } catch (err) {
    console.error('owner email failed', err);
    if (!env.LEADS_WEBHOOK_URL) return json({ ok: false, error: 'We couldn’t add you just now. Please try again.' }, 502);
  }

  const background: Promise<unknown>[] = [];
  if (emailReady) {
    const eta = business.mobileComingSoon.eta;
    background.push(
      sendEmail(env, {
        from: env.BOOKING_FROM_EMAIL,
        to: [email],
        reply_to: business.email,
        subject: `You’re on the mobile detailing waitlist: ${business.name}`,
        html: `<div style="font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;color:#111">
          <p>Hi ${esc(name.split(' ')[0])},</p>
          <p>Thanks for joining the ${esc(business.name)} mobile detailing waitlist. Mobile service is coming${eta ? ` ${esc(eta)}` : ' soon'}, and you will hear from us first when booking opens in ${esc(city)}.</p>
          <p>Need a detail before then? Drop-off is open now: <a href="${esc(business.url)}/book">${esc(business.domain)}/book</a></p>
        </div>`,
      }).catch((err) => console.error('customer email failed', err)),
    );
  }
  if (env.LEADS_WEBHOOK_URL) {
    const row = {
      sheet: 'Waitlist',
      createdAt,
      type: 'Mobile waitlist',
      name,
      email,
      city,
      sourceFirst: sourceLabel(attribution.first),
      sourceLast: sourceLabel(attribution.last),
      landingFirst: attribution.first?.landing ?? '',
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
    if (emailReady) background.push(post);
    else if (!(await post)) return json({ ok: false, error: 'We couldn’t add you just now. Please try again.' }, 502);
  }
  waitUntil(Promise.all(background));

  return json({ ok: true });
}

export const onRequestGet = () => json({ ok: false, error: 'Method not allowed' }, 405);
