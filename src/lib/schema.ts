/**
 * Structured data (JSON-LD) Google reads to understand the business.
 * Validate with https://search.google.com/test/rich-results after deploying.
 */
import { business, showPhone } from '../data/business';
import { packages, type Package } from '../data/services';

const BIZ_ID = `${business.url}/#business`;

const dayMap: Record<string, string> = {
  Monday: 'https://schema.org/Monday',
  Tuesday: 'https://schema.org/Tuesday',
  Wednesday: 'https://schema.org/Wednesday',
  Thursday: 'https://schema.org/Thursday',
  Friday: 'https://schema.org/Friday',
  Saturday: 'https://schema.org/Saturday',
  Sunday: 'https://schema.org/Sunday',
};

export function localBusinessSchema() {
  const sameAs = [
    business.social.instagram,
    business.social.facebook,
    business.social.tiktok,
    business.google.mapsUrl,
  ].filter(Boolean);

  return {
    '@context': 'https://schema.org',
    // AutoWash is schema.org's detailing-friendly subtype of AutomotiveBusiness.
    '@type': ['AutoWash', 'LocalBusiness'],
    '@id': BIZ_ID,
    name: business.name,
    url: business.url,
    logo: `${business.url}/logo.png`,
    image: [`${business.url}/og-image.png`],
    description: business.tagline,
    ...(showPhone ? { telephone: business.phoneE164 } : {}),
    email: business.email,
    priceRange: business.priceRange,
    address: {
      '@type': 'PostalAddress',
      ...(business.address.street ? { streetAddress: business.address.street } : {}),
      addressLocality: business.address.city,
      addressRegion: business.address.region,
      postalCode: business.address.postalCode,
      addressCountry: business.address.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: business.geo.lat,
      longitude: business.geo.lng,
    },
    areaServed: [
      ...business.serviceAreas.map((c) => ({
        '@type': 'City',
        name: `${c}, ${business.address.region}`,
      })),
      ...business.counties.map((c) => ({
        '@type': 'AdministrativeArea',
        name: `${c}, ${business.address.region}`,
      })),
    ],
    openingHoursSpecification: business.hours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days.map((d) => dayMap[d]),
      opens: h.opens,
      closes: h.closes,
    })),
    sameAs,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Auto detailing services',
      itemListElement: packages.map((p) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: p.name,
          url: `${business.url}/services/${p.slug}`,
        },
        priceSpecification: {
          '@type': 'PriceSpecification',
          minPrice: Math.min(...Object.values(p.prices)),
          maxPrice: Math.max(...Object.values(p.prices)),
          priceCurrency: 'USD',
        },
      })),
    },
  };
}

export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${business.url}/#website`,
    url: business.url,
    name: business.name,
    publisher: { '@id': BIZ_ID },
  };
}

export function serviceSchema(s: Package) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: s.name,
    serviceType: 'Auto detailing',
    description: s.intro[0],
    url: `${business.url}/services/${s.slug}`,
    provider: { '@id': BIZ_ID },
    areaServed: business.serviceAreas.map((c) => ({
      '@type': 'City',
      name: `${c}, ${business.address.region}`,
    })),
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: Math.min(...Object.values(s.prices)),
      highPrice: Math.max(...Object.values(s.prices)),
      offerCount: Object.keys(s.prices).length,
    },
  };
}

export function faqSchema(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function breadcrumbSchema(crumbs: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: `${business.url}${c.path}`,
    })),
  };
}
