/**
 * Captions for gallery photos, keyed by file name without its number prefix or
 * extension (01-audi-a4-paint-gloss-detail.jpg → 'audi-a4-paint-gloss-detail').
 *
 * A photo without an entry still shows; its caption comes from the file name.
 * Categories come from words in the file name (see categoryFor in lib/gallery).
 */
export interface Caption {
  /** The vehicle, or the part of it, e.g. "Audi A4" or "Engine bay". */
  vehicle: string;
  /** What was done or what the photo shows. */
  work?: string;
}

export const captions: Record<string, Caption> = {
  'toyota-corolla-cross-exterior-detail-ogden': { vehicle: 'Toyota Corolla Cross', work: 'Exterior detail in Ogden' },
  'audi-a4-paint-gloss-detail': { vehicle: 'Audi A4', work: 'Paint gloss' },
  'audi-r8-v10-plus-exterior-detail': { vehicle: 'Audi R8 V10 Plus', work: 'Exterior detail' },
  'kia-telluride-leather-interior-detail': { vehicle: 'Kia Telluride', work: 'Leather interior' },
  'corolla-cross-exterior-detail': { vehicle: 'Toyota Corolla Cross', work: 'Exterior detail' },
  'corolla-cross-interior-detail': { vehicle: 'Toyota Corolla Cross', work: 'Interior detail' },
  'audi-a4-rear-quarter-shine': { vehicle: 'Audi A4', work: 'Rear quarter shine' },
  'kia-telluride-exterior-night': { vehicle: 'Kia Telluride', work: 'Exterior at night' },
  'leather-rear-seat-cleaning': { vehicle: 'Leather rear seats', work: 'Cleaning' },
  'audi-a4-paint-reflection': { vehicle: 'Audi A4', work: 'Paint reflection' },
  'jeep-gladiator-hood-trim-detail': { vehicle: 'Jeep Gladiator', work: 'Hood and trim' },
  'corolla-cross-side-profile': { vehicle: 'Toyota Corolla Cross', work: 'Side profile' },
  'front-seat-dash-interior-detail': { vehicle: 'Front seats and dash', work: 'Interior detail' },
  'suv-rear-seat-floor-mat-cleaning': { vehicle: 'SUV rear seats', work: 'Floor mat cleaning' },
  'kia-telluride-headlight-detail': { vehicle: 'Kia Telluride', work: 'Headlight detail' },
  'engine-bay-cleaning': { vehicle: 'Engine bay', work: 'Cleaning' },
  'kia-telluride-carpet-vacuum-lines': { vehicle: 'Kia Telluride', work: 'Carpet vacuum lines' },
  'cargo-area-vacuum-detail': { vehicle: 'Cargo area', work: 'Vacuum and detail' },
  'kia-telluride-wheel-tire-shine': { vehicle: 'Kia Telluride', work: 'Wheels and tire shine' },
  'costa-vida-fleet-van-detail': { vehicle: 'Fleet van', work: 'Commercial vehicle detail' },
  'corolla-cross-rear-seat-detail': { vehicle: 'Toyota Corolla Cross', work: 'Rear seats' },
  'audi-a4-car-meet-ogden': { vehicle: 'Audi A4', work: 'At a car meet in Ogden' },
  'cargo-carpet-cleaning': { vehicle: 'Cargo carpet', work: 'Cleaning' },
};

/**
 * Which photo shows where, by the same file-name key as above. A key that no
 * longer matches a photo falls back to the first photo in the right category.
 */
export const featured = {
  servicesHero: 'corolla-cross-exterior-detail',
  packages: {
    'express-refresh': 'kia-telluride-wheel-tire-shine',
    'full-detail': 'kia-telluride-leather-interior-detail',
    'showroom-restoration': 'engine-bay-cleaning',
  } as Record<string, string>,
};
