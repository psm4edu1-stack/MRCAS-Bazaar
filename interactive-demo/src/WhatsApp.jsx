import { formatINR } from './utils/formatters';

export function orderMessage(cart, total) {
  return [
    'MRCAS Bazaar order preview',
    ...cart.map(item => [
      item.name, item.selectedSize, item.selectedColour,
      'Qty ' + item.qty, formatINR(item.price * item.qty)
    ].filter(Boolean).join(' - ')),
    'Subtotal ' + formatINR(total),
    'Delivery only - Cash on Delivery (COD)',
    'Delivery charges: Pending approval',
    'Final payable amount: Pending approval'
  ].join('\n');
}

export default function WhatsApp({message}) {
  return <details>
    <summary>Review sample message (sending disabled)</summary>
    <p className="whitespace-pre-wrap wrap-anywhere">{message}</p>
  </details>;
}
