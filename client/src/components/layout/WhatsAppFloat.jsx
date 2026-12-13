import { MessageCircle } from 'lucide-react';
import { WHATSAPP_NUMBER } from '../../config/constants';
import { buildWhatsAppUrl } from '../../utils/formatters';

export default function WhatsAppFloat() {
  const url = buildWhatsAppUrl(
    WHATSAPP_NUMBER,
    'Hello MRCAS Bazaar team! I would like to enquire about a handmade product or service.'
  );

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-whatsapp-600 hover:bg-whatsapp-700 text-white px-4 py-3 text-sm font-semibold shadow-lg transition-transform hover:scale-105"
    >
      <MessageCircle className="h-4 w-4" />
      <span>WhatsApp us</span>
    </a>
  );
}
