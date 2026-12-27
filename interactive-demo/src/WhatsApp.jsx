import { WHATSAPP_NUMBER } from './config/constants';
import { formatINR } from './utils/formatters';

export function orderMessage(cart, total) {
  return [
    'MRCAS Bazaar order request',
    ...cart.map(item => [
      item.name, item.selectedSize, item.selectedColour, item.personalisationNote,
      'Qty ' + item.qty, formatINR(item.price * item.qty)
    ].filter(Boolean).join(' - ')),
    'Total ' + formatINR(total)
  ].join('\n');
}

export default function WhatsApp({message, children}) {
  if (!WHATSAPP_NUMBER) return <div>
    <p>Preview only. WhatsApp is unavailable. For enquiries, contact the college.</p>
    <details><summary>Review message</summary><p className="whitespace-pre-wrap wrap-anywhere">{message}</p></details>
    <a className="underline" href="tel:+919363486088">Call the college</a>
  </div>;
  return <div>
    <p>Send the message in WhatsApp. The team will confirm pricing and availability.</p>
    <a className="market-action text-white!" target="_blank" rel="noopener noreferrer"
      href={'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(message)}>{children}</a>
  </div>;
}
