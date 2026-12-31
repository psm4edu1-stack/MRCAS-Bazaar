export const PREVIEW = import.meta.env.VITE_READ_ONLY_PREVIEW === 'true';
export const API_URL = PREVIEW || import.meta.env.MODE==='isolated' ? '/api/v1' : import.meta.env.VITE_API_URL || '/api/v1';
export const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '';
export const UPI_ID = import.meta.env.VITE_UPI_ID || '';
export const UPI_QR_PATH = import.meta.env.VITE_UPI_QR_PATH || '';
export const SITE_URL = import.meta.env.VITE_SITE_URL || window.location.origin;

export const TOP_CATEGORIES = [
  { name: 'Home Décor', slug: 'home-decor' },
  { name: 'Accessories', slug: 'accessories' },
  { name: 'Others', slug: 'others' },
  { name: 'Services', slug: 'services' },
];
