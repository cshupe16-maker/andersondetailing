/**
 * Where "Book" buttons go. Square Appointments is the booking system:
 *  - Square embed configured  → our /book page (widget embedded there)
 *  - Square link configured   → straight to Square (package deep link if set)
 *  - nothing configured yet   → /book, which offers the contact options + photo quote
 */
import { business } from '../data/business';

const sq = business.square;

export const squareConfigured = Boolean(sq.bookingUrl || sq.embedSrc);

export function bookHref(packageSlug?: string): string {
  if (sq.embedSrc) return packageSlug ? `/book?package=${packageSlug}` : '/book';
  if (packageSlug && sq.packageUrls[packageSlug]) return sq.packageUrls[packageSlug];
  if (sq.bookingUrl) return sq.bookingUrl;
  return packageSlug ? `/book?package=${packageSlug}` : '/book';
}

export const isExternal = (href: string) => /^https?:\/\//.test(href);
