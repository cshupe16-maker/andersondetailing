/**
 * REAL customer reviews only, copied from Google (with permission / public).
 * The reviews section stays hidden until at least one is added here.
 *
 * Do NOT invent reviews: it is against FTC rules and Google's policies.
 */
export interface Review {
  name: string; // e.g. "Jessica M."
  text: string;
  rating: 1 | 2 | 3 | 4 | 5;
  vehicle?: string; // e.g. "2019 Tacoma"
  service?: string; // e.g. "Full Detail"
  source?: 'Google' | 'Facebook' | 'Instagram';
}

export const reviews: Review[] = [];
