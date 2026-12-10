/**
 * The Google review request email, shared by the Square webhook (automatic,
 * after each paid job) and /api/review-request (manual: past customers, tests).
 *
 * Every customer gets the same ask. Never filter by how happy someone seems:
 * Google treats selective asking ("review gating") as a policy violation.
 */
import { business } from '../data/business';

export interface ReviewEnv {
  RESEND_API_KEY?: string;
  BOOKING_FROM_EMAIL?: string;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const reviewLink = `${business.url}/review`;

export function reviewEmail(firstName: string) {
  const hi = firstName ? `Hi ${esc(firstName)},` : 'Hi there,';
  const from = esc(business.reviewRequests.senderFirstName);
  const subject = `Thanks for choosing ${business.name}`;
  const html = `<div style="font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;color:#111;max-width:520px">
    <p>${hi}</p>
    <p>Thanks again for letting me take care of your vehicle. I hope you are loving how it turned out.</p>
    <p>I am a small local business, and Google reviews are how new customers find me. If you have a minute, would you leave a quick review? It makes a huge difference.</p>
    <p style="margin:28px 0">
      <a href="${reviewLink}" style="background:#e3a33b;color:#111;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px;display:inline-block">Leave a Google review</a>
    </p>
    <p>If anything was not right, just reply to this email and I will make it right.</p>
    <p>Thanks,<br/>${from}<br/>${esc(business.name)}</p>
  </div>`;
  const text = `${hi.replace(/&#39;/g, "'")}

Thanks again for letting me take care of your vehicle. I hope you are loving how it turned out.

I am a small local business, and Google reviews are how new customers find me. If you have a minute, would you leave a quick review? It makes a huge difference.

${reviewLink}

If anything was not right, just reply to this email and I will make it right.

Thanks,
${business.reviewRequests.senderFirstName}
${business.name}`;
  return { subject, html, text };
}

/**
 * Sends (or schedules) the review email through Resend.
 * `idempotencyKey` stops duplicates when Square retries a webhook (24h window).
 */
export async function sendReviewEmail(
  env: ReviewEnv,
  to: { email: string; firstName?: string },
  opts: { sendAt?: Date; idempotencyKey?: string } = {},
) {
  if (!env.RESEND_API_KEY || !env.BOOKING_FROM_EMAIL) throw new Error('Email is not configured (RESEND_API_KEY, BOOKING_FROM_EMAIL).');
  const { subject, html, text } = reviewEmail(to.firstName ?? '');
  const headers: Record<string, string> = { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' };
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey.slice(0, 256);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from: env.BOOKING_FROM_EMAIL,
      to: [to.email],
      reply_to: business.email,
      subject,
      html,
      text,
      ...(opts.sendAt ? { scheduled_at: opts.sendAt.toISOString() } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return (await res.json()) as { id: string };
}
