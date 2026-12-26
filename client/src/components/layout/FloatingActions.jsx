import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { WHATSAPP_NUMBER } from '../../config/constants';
import { buildWhatsAppUrl, formatINR } from '../../utils/formatters';
import { useStore } from '../../context/StoreContext';

const QUICK_PROMPTS = [
  'Gifts under ₹400',
  'Book Mehandi',
  'Custom saree',
  'Track my order',
];

export default function FloatingActions() {
  const { products, purchasesDisabled, submissionsDisabled } = useStore();
  const [aiOpen, setAiOpen] = useState(false);
  const [input, setInput] = useState('');
  const quickPrompts =
    purchasesDisabled || submissionsDisabled
      ? ['Gifts under ₹400', 'Browse services', 'Explore shop']
      : QUICK_PROMPTS;
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text:
        purchasesDisabled || submissionsDisabled
          ? 'Hi! I am the MRCAS Bazaar Assistant. Ask me to find handmade gifts or browse our student styling services (preview mode: ordering and bookings are disabled).'
          : 'Hi! I am the MRCAS Bazaar Assistant. Ask me to find handmade gifts, check prices, book styling services, or track an order.',
      links: [],
    },
  ]);

  const whatsappUrl = WHATSAPP_NUMBER
    ? buildWhatsAppUrl(
        WHATSAPP_NUMBER,
        'Hello MRCAS Bazaar team! I would like to enquire about a handmade product or service.'
      )
    : '';

  const handleQuery = (queryText) => {
    const q = queryText.trim();
    if (!q) return;
    const lower = q.toLowerCase();

    let replyText = '';
    let links = [];

    if (lower.includes('track') || lower.includes('order')) {
      if (purchasesDisabled) {
        replyText = 'Order tracking and checkout are temporarily unavailable during this preview.';
        links = [{ label: 'Browse All Products', to: '/shop' }];
      } else {
        replyText = 'You can track any order using your Order ID (e.g. MB-2612-0001) and mobile number.';
        links = [{ label: 'Open Track Order', to: '/track-order' }];
      }
    } else if (lower.includes('custom')) {
      if (submissionsDisabled) {
        replyText = 'Custom order submissions are temporarily unavailable during this preview.';
        links = [{ label: 'Browse All Products', to: '/shop' }];
      } else {
        replyText =
          'Want custom colours or motifs? Submit a Custom Order request and our CDFT students will reply with a sketch and quote.';
        links = [{ label: 'Request Custom Piece', to: '/custom-order' }];
      }
    } else if (
      lower.includes('mehandi') ||
      lower.includes('nail') ||
      lower.includes('hair') ||
      lower.includes('pleat') ||
      lower.includes('service')
    ) {
      if (submissionsDisabled) {
        replyText =
          'You can browse our Mehandi, Nail Art, Hair-do, and Saree Pre-pleating services in read-only preview mode. Bookings are temporarily disabled.';
        links = [{ label: 'View Services', to: '/services' }];
      } else {
        replyText =
          'You can book Mehandi, Nail Art, Hair-do, or Saree Pre-pleating on campus or at your venue in Madurai.';
        links = [{ label: 'Book a Service Slot', to: '/services' }];
      }
    } else {
      const budgetMatch = lower.match(/under\s*₹?\s*(\d+)/);
      const maxPrice = budgetMatch ? Number(budgetMatch[1]) : null;
      const matched = products
        .filter((p) => {
          if (maxPrice !== null) return Number(p.price) <= maxPrice;
          return `${p.name} ${p.category} ${p.subcategory} ${p.shortDescription}`
            .toLowerCase()
            .includes(lower);
        })
        .slice(0, 3);

      if (matched.length > 0) {
        replyText = maxPrice
          ? `Here are handmade options under ${formatINR(maxPrice)}:`
          : `I found ${matched.length} matching item(s) for "${q}":`;
        links = matched.map((item) => ({
          label: `${item.name} (${formatINR(item.price)})`,
          to: `/product/${item.slug}`,
        }));
      } else {
        replyText = submissionsDisabled
          ? `I couldn't find an exact match for "${q}". Browse our full catalog!`
          : `I couldn't find an exact match for "${q}". Browse our full catalog or request a custom piece!`;
        links = [
          { label: 'Browse All Products', to: '/shop' },
          ...(!submissionsDisabled ? [{ label: 'Request Custom Order', to: '/custom-order' }] : []),
        ];
      }
    }

    setMessages((prev) => [
      ...prev,
      { role: 'user', text: q, links: [] },
      { role: 'assistant', text: replyText, links },
    ]);
    setInput('');
  };

  return (
    <>
      {/* AI Assistant Popover */}
      {aiOpen && (
        <div className="fixed bottom-[calc(8.25rem+env(safe-area-inset-bottom))] md:bottom-36 right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] max-w-sm bg-porcelain border border-sand rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[min(65dvh,calc(100dvh-10rem))]">
          <div className="bg-midnight text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold" />
              <span className="font-semibold text-sm">MRCAS AI Assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setAiOpen(false)}
              className="p-1 rounded-lg hover:bg-porcelain/10"
              aria-label="Close AI Assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-ivory text-xs sm:text-sm">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-midnight text-white'
                      : 'bg-porcelain border border-sand text-midnight'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.links?.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[90%]">
                    {msg.links.map((lnk) => (
                      <Link
                        key={lnk.to + lnk.label}
                        to={lnk.to}
                        onClick={() => setAiOpen(false)}
                        className="px-2.5 py-1 rounded-lg bg-ivory text-midnight border border-sand text-xs font-semibold hover:bg-midnight hover:text-white transition-colors"
                      >
                        {lnk.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Quick Chips */}
          <div className="px-3 py-2 bg-porcelain border-t border-sand flex gap-1.5 overflow-x-auto no-scrollbar">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleQuery(prompt)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-sand hover:bg-ivory text-midnight text-[11px] font-medium"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleQuery(input);
            }}
            className="p-2.5 bg-porcelain border-t border-sand flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about gifts, bangles, services..."
              className="flex-1 px-3 py-2 text-xs sm:text-sm bg-ivory border border-sand rounded-xl focus:outline-none focus:border-charcoal"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-midnight text-white hover:bg-deep-navy"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Action Buttons (WhatsApp + AI Assistant) */}
      <div className="support-actions flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => setAiOpen((prev) => !prev)}
          aria-expanded={aiOpen}
          aria-label={aiOpen ? 'Hide AI Assistant' : 'Open AI Assistant'}
          title="AI Assistant"
          className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-midnight hover:bg-midnight text-white shadow-sm flex items-center justify-center border border-white/15 transition-transform hover:scale-105"
        >
          <Bot className="h-5 w-5" />
        </button>

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat on WhatsApp"
            title="Customer chat on WhatsApp"
            className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-cobalt hover:bg-midnight text-white shadow-sm flex items-center justify-center transition-transform hover:scale-105"
          >
            <MessageCircle className="h-5 w-5" />
          </a>
        )}
      </div>
    </>
  );
}
