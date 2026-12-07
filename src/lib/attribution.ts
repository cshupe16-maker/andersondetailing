/**
 * Lead-source attribution.
 *
 * Stores the first and latest "touch" (UTM params, Google click id, referrer,
 * landing page) in localStorage. The booking form sends it with every request,
 * so the job-tracking sheet shows whether a customer came from Google Business
 * Profile, Google search, Instagram, etc.
 *
 * Tip: set the Google Business Profile "Website" link to
 *   https://andersondetail.com/?utm_source=google&utm_medium=organic&utm_campaign=gbp
 * and the Instagram bio link to
 *   https://andersondetail.com/?utm_source=instagram&utm_medium=social&utm_campaign=bio
 */
const FIRST = 'aad_first_touch';
const LAST = 'aad_last_touch';

export interface Touch {
  source: string;
  medium: string;
  campaign: string;
  gclid?: string;
  referrer: string;
  landing: string;
  at: string;
}

function readTouch(): Touch | null {
  const p = new URLSearchParams(location.search);
  const ref = document.referrer && !document.referrer.includes(location.host) ? document.referrer : '';
  const utmSource = p.get('utm_source');
  const gclid = p.get('gclid') ?? undefined;
  if (!utmSource && !gclid && !ref) return null; // internal navigation: not a new touch

  let source = utmSource ?? '';
  let medium = p.get('utm_medium') ?? '';
  if (!source && gclid) { source = 'google'; medium = 'cpc'; }
  if (!source && ref) {
    const host = new URL(ref).hostname.replace(/^www\./, '');
    source = host;
    medium = /google|bing|duckduckgo|yahoo/.test(host) ? 'organic' : /instagram|facebook|tiktok|t\.co|x\.com/.test(host) ? 'social' : 'referral';
  }
  return {
    source,
    medium,
    campaign: p.get('utm_campaign') ?? '',
    gclid,
    referrer: ref,
    landing: location.pathname + location.search,
    at: new Date().toISOString(),
  };
}

export function captureAttribution() {
  try {
    const touch = readTouch();
    const direct: Touch = { source: '(direct)', medium: '(none)', campaign: '', referrer: '', landing: location.pathname, at: new Date().toISOString() };
    if (!localStorage.getItem(FIRST)) localStorage.setItem(FIRST, JSON.stringify(touch ?? direct));
    if (touch) localStorage.setItem(LAST, JSON.stringify(touch));
  } catch {
    /* storage blocked (private mode) — fine */
  }
}

export function getAttribution(): { first: Touch | null; last: Touch | null } {
  try {
    return {
      first: JSON.parse(localStorage.getItem(FIRST) ?? 'null'),
      last: JSON.parse(localStorage.getItem(LAST) ?? 'null'),
    };
  } catch {
    return { first: null, last: null };
  }
}
