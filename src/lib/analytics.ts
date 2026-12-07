/** Send a GA4 event if GA is configured; silently no-op otherwise. */
export function track(event: string, params: Record<string, unknown> = {}) {
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag === 'function') w.gtag('event', event, params);
}
