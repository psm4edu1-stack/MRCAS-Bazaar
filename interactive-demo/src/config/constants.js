const number = (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/^\+/, '');
export const WHATSAPP_NUMBER = /^[1-9]\d{7,14}$/.test(number) ? number : '';
export const PREVIEW = false;
