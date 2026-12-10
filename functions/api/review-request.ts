/**
 * POST /api/review-request — send the review email by hand.
 * For past customers, one-offs, and testing. Requires the admin token.
 *
 *   curl -X POST https://andersondetail.com/api/review-request \
 *     -H "Authorization: Bearer $REVIEW_ADMIN_TOKEN" \
 *     -H "Content-Type: application/json" \
 *     -d '{"email":"someone@example.com","firstName":"Sam"}'
 *
 * Add "test": true to send even before the Google review link is set.
 *
 * Env: REVIEW_ADMIN_TOKEN (secret), RESEND_API_KEY, BOOKING_FROM_EMAIL, optional REVIEW_KV.
 */
import { business } from '../../src/data/business';
import { sendReviewEmail } from '../../src/lib/review-email';

interface Env {
  REVIEW_ADMIN_TOKEN?: string;
  RESEND_API_KEY?: string;
  BOOKING_FROM_EMAIL?: string;
  REVIEW_KV?: { get(k: string): Promise<string | null>; put(k: string, v: string): Promise<void> };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const token = env.REVIEW_ADMIN_TOKEN;
  if (!token) return json({ ok: false, error: 'not configured' }, 503);
  if (request.headers.get('authorization') !== `Bearer ${token}`) return json({ ok: false, error: 'unauthorized' }, 401);

  let body: { email?: string; firstName?: string; test?: boolean; force?: boolean };
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'send JSON: {"email": "...", "firstName": "..."}' }, 400);
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'bad email' }, 422);
  if (!business.google.reviewUrl && !body.test) {
    return json({ ok: false, error: 'Google review link not set yet; add "test": true to send anyway' }, 409);
  }
  if (env.REVIEW_KV && !body.force && !body.test && (await env.REVIEW_KV.get(`asked:${email}`))) {
    return json({ ok: false, error: 'already asked this customer; add "force": true to send again' }, 409);
  }

  try {
    const { id } = await sendReviewEmail(env, { email, firstName: String(body.firstName ?? '').slice(0, 40) });
    if (!body.test) await env.REVIEW_KV?.put(`asked:${email}`, new Date().toISOString());
    return json({ ok: true, id });
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : 'send failed' }, 502);
  }
}

export const onRequestGet = () => json({ ok: false, error: 'Method not allowed' }, 405);
