import { INDIAN_STATES } from './shipping.mjs';

export const emptyServiceAddress = {
  house: '', street: '', area: '', landmark: '', city: '', state: '', pin: ''
};

export function serviceAddressError(address) {
  if (!address || typeof address !== 'object') return 'Enter the service address.';
  for (const key of Object.keys(emptyServiceAddress)) {
    const value = address[key];
    if (key === 'landmark' && value === undefined) continue;
    if (typeof value !== 'string' || value.length > 120 || /[\u0000-\u001f\u007f]/.test(value) ||
        (key !== 'landmark' && !value.trim())) {
      return 'Complete the house, street, area, city, state and PIN fields.';
    }
  }
  if (!INDIAN_STATES.includes(address.state)) return 'Choose an Indian state or union territory.';
  if (!/^[1-9][0-9]{5}$/.test(address.pin)) return 'Enter a valid six-digit PIN code.';
  return '';
}

export function formatServiceAddress({ house, street, area, landmark, city, state, pin }) {
  return [house, street, area, landmark, city, state, pin].map(value => value?.trim()).filter(Boolean).join(', ');
}
