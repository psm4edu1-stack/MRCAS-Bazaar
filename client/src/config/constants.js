const isProd = import.meta.env.PROD;

export const API_URL =
  import.meta.env.VITE_API_URL || (isProd ? '' : 'http://localhost:5000/api/v1');
export const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '';
export const UPI_ID = import.meta.env.VITE_UPI_ID || '';
export const SITE_URL =
  import.meta.env.VITE_SITE_URL ||
  (isProd ? (typeof window !== 'undefined' ? window.location.origin : '') : 'http://localhost:5173');
export const STAGING_PREVIEW = import.meta.env.VITE_STAGING_PREVIEW === 'true';

export const TOP_CATEGORIES = [
  { name: 'Home Décor', slug: 'home-decor' },
  { name: 'Accessories', slug: 'accessories' },
  { name: 'Others', slug: 'others' },
  { name: 'Services', slug: 'services' },
];
