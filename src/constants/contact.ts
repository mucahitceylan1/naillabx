/** Locality for structured data (aligned with footer). */
export const STUDIO_GEO = {
  addressLocality: 'Çanakkale',
  addressCountry: 'TR',
} as const;

/** Single source for public contact info (Footer, FAB, WhatsApp links). */
export const CONTACT = {
  /** E.164 digits only, no + */
  phoneDigits: '905441234567',
  /** Shown in UI */
  phoneDisplay: '(0544) 123 45 67',
  /** For tel: links */
  get telHref() {
    return `tel:+${this.phoneDigits}`;
  },
  instagramUrl: 'https://www.instagram.com/naillab.byildem/',
  instagramHandle: '@naillab.byildem',
} as const;
