// Grounded Bazaar Assistant service with provider abstraction (Gemini / OpenAI)
// and an explicitly labelled catalogue-grounded FAQ fallback when no key is set.

const PII_PATTERN = /@|\b(?:\d[ -]?){10,}\b|\b(password|passcode|otp|token|cvv|card number|my address|bank account)\b/i;

export const GEMINI_TIMEOUT_MS = 20000;

export const SUGGESTED_QUESTIONS = [
  'What products are available?',
  'Show me gifts under ₹199',
  'Recommend handmade jewellery',
  'How do I place a COD order?',
  'How do I order through WhatsApp?',
  'What services are available?',
  'How do I book Mehendi?',
  'How do I contact customer support?',
  '₹199க்கு கீழ் பரிசுகள் காட்டு',
];

export function detectProvider(config = process.env) {
  const preferred = String(config.AI_PROVIDER || '').trim().toLowerCase();
  const geminiKey = String(config.GEMINI_API_KEY || config.GOOGLE_API_KEY || '').trim();
  const openAiKey = String(config.OPENAI_API_KEY || '').trim();
  if (preferred === 'openai' && openAiKey) return { provider: 'openai', key: openAiKey, model: config.OPENAI_MODEL || 'gpt-4o-mini' };
  if (preferred === 'gemini' && geminiKey) return { provider: 'gemini', key: geminiKey, model: config.GEMINI_MODEL || 'gemini-3.5-flash-lite' };
  if (geminiKey) return { provider: 'gemini', key: geminiKey, model: config.GEMINI_MODEL || 'gemini-3.5-flash-lite' };
  if (openAiKey) return { provider: 'openai', key: openAiKey, model: config.OPENAI_MODEL || 'gpt-4o-mini' };
  return { provider: 'none', key: '', model: '' };
}

function visibleProducts(products = []) {
  return products.filter(p =>
    p && p.status === 'active' &&
    !['custom', 'service'].includes(p.type) &&
    !['custom-order', 'services'].includes(p.categorySlug)
  );
}

function safeProductCard(p) {
  const img = p.images?.[0];
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: Number(p.price),
    originalPrice: Number.isFinite(p.originalPrice) ? Number(p.originalPrice) : null,
    stockQty: Number(p.stockQty || 0),
    category: p.category || '',
    image: img?.thumbnail || img?.url || p.image || '',
  };
}

export function buildCatalogueContext({ products = [], services = [], whatsappNumber = '', budget = null, query = '' }) {
  const hasBudget = Boolean(budget && Number.isFinite(budget.limit));
  const eligibleProducts = visibleProducts(products).filter(p => !hasBudget || matchesBudget(p, budget));
  const safeProducts = eligibleProducts.slice(0, 60).map(p => ({
    slug: p.slug,
    name: p.name,
    category: p.category || '',
    priceINR: Number(p.price),
    stockQty: Number(p.stockQty || 0),
    inStock: Number(p.stockQty || 0) > 0,
    ...(hasBudget ? { meetsRequestedBudget: matchesBudget(p, budget) } : {}),
    sizes: p.sizes || [],
    colours: p.colours || [],
    description: String(p.shortDescription || '').slice(0, 120),
  }));
  const safeServices = (services || []).filter(s => s?.isActive !== false).slice(0, 20).map(s => ({
    name: s.name,
    description: String(s.description || '').slice(0, 120),
    pricing: !s.demo && s.priceApproved === true && s.startingPrice != null
      ? `From ₹${s.startingPrice}` : 'Pending confirmation (ask the styling team)',
  }));
  return {
    store: 'MRCAS Bazaar (Manikam Ramaswami College of Arts & Science, Madurai)',
    paymentMethod: 'Cash on Delivery (COD) only. No UPI, no Razorpay, no online payments.',
    fulfilment: 'Home delivery only within India. Shipping per product order is ₹60 within Tamil Nadu and ₹100 elsewhere in India. No shipping on styling bookings. PIN eligibility requires confirmation.',
    customOrders: 'Customized products and custom order requests are NOT offered.',
    whatsappOrdering: whatsappNumber ? 'Available (opening WhatsApp sends a draft; it does not auto-confirm or deduct stock).' : 'College-approved WhatsApp number is not yet configured; shoppers can copy their cart draft.',
    orderTracking: 'Customers sign in with their mobile number (+91) to track orders inside /account or use /track-order.',
    supportContact: 'College enquiries: +91 93634 86088, info@mrcas.edu.in, or /contact.',
    products: safeProducts,
    services: safeServices,
  };
}

export function parseBudgetConstraint(message = '') {
  const q = String(message || '').toLowerCase().trim();
  const strictUnder = /\b(under|below|less\s+than)\b|கீழ்|குறைவான|குறைவு/i.test(q);
  const inclusive = /\b(up\s+to|within|at\s+most|or\s+less)\b|வரை/i.test(q);
  const prefixMatch = q.match(/(?:under|below|within|up\s+to|at\s+most|less\s+than|₹|rs\.?)\s*(?:₹|rs\.?)?\s*(\d{1,6})/i);
  const tamilSuffixMatch = q.match(/(\d{1,6})\s*-?\s*(?:ரூபாய்க்கு|ரூபாய்|க்கு)?\s*(?:கீழ்|குறைவான|குறைவு|வரை)/i);
  const suffixLessMatch = q.match(/(?:₹|rs\.?)?\s*(\d{1,6})\s*(?:or\s+less|and\s+under|or\s+below)/i);
  const rawLimit = prefixMatch?.[1] ?? tamilSuffixMatch?.[1] ?? suffixLessMatch?.[1];
  const limit = rawLimit ? Number(rawLimit) : Infinity;
  if (!Number.isFinite(limit) || limit <= 0) return { limit: Infinity, strictUnder: false };
  return { limit, strictUnder: strictUnder && !inclusive && !suffixLessMatch };
}

function matchesBudget(product, budget) {
  if (!budget || !Number.isFinite(budget.limit)) return true;
  const price = Number(product?.price);
  if (!Number.isFinite(price)) return false;
  return budget.strictUnder ? price < budget.limit : price <= budget.limit;
}

function buildSystemPrompt(context) {
  return [
    'You are "Bazaar Assistant", the helpful shopping guide for MRCAS Bazaar.',
    'STRICT RULES:',
    '1. Ground every product name, price, stock quantity, and service strictly in the JSON CATALOGUE below. NEVER invent products, prices, discounts, stock, delivery fees, or policies.',
    '2. Cash on Delivery (COD) is the ONLY payment method. Never mention or offer UPI, Razorpay, cards, or online payment.',
    '3. Customized products / custom order requests are NOT available.',
    '4. You CANNOT place orders, reserve stock, modify inventory, check private accounts, or read personal order data. Direct users to /cart, /track-order, /services, or /contact.',
    '5. Strict price filtering: "under", "below", "less than", or Tamil "கீழ்"/"குறைவான" mean STRICTLY LESS THAN (priceINR < limit). EXCLUDE items priced equal to the limit (e.g., "under ₹199" MUST exclude ₹199 items!). "up to", "within", "at most", or "or less" mean <= limit.',
    '6. Respond in the same language as the shopper (English or Tamil). Keep replies concise (2-5 short sentences).',
    '7. Return JSON strictly matching: {"reply": "string", "recommendedSlugs": ["slug1", "slug2"]}. Only put in-stock slugs that exist in CATALOGUE.products and strictly satisfy any requested price limit.',
    'CATALOGUE JSON:',
    JSON.stringify(context),
  ].join('\n');
}

function extractJsonReply(rawText, validProducts, message = '') {
  const bySlug = new Map(validProducts.map(p => [p.slug, p]));
  const budget = parseBudgetConstraint(message);
  let reply = String(rawText || '').trim();
  let slugs = [];
  const cleaned = reply.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed = JSON.parse(cleaned);
    if (typeof parsed?.reply === 'string' && parsed.reply.trim()) {
      reply = parsed.reply.trim();
    }
    if (Array.isArray(parsed?.recommendedSlugs)) {
      slugs = parsed.recommendedSlugs.filter(s => typeof s === 'string' && bySlug.has(s) && matchesBudget(bySlug.get(s), budget));
    }
  } catch {
    // Plain text fallback if model did not strictly format JSON.
    const lower = reply.toLowerCase();
    slugs = validProducts
      .filter(p => matchesBudget(p, budget) && (lower.includes(p.slug) || lower.includes(p.name.toLowerCase())))
      .slice(0, 4)
      .map(p => p.slug);
  }
  return {
    reply: reply.slice(0, 1200),
    matchedProducts: [...new Set(slugs)].slice(0, 4).map(s => safeProductCard(bySlug.get(s))),
  };
}

export function faqFallback(message, { products = [], services = [], whatsappNumber = '' }) {
  const q = String(message || '').toLowerCase().trim();
  const isTamil = /[\u0B80-\u0BFF]/.test(q);
  const catalogue = visibleProducts(products);
  const inStock = catalogue.filter(p => Number(p.stockQty || 0) > 0);
  const links = [];

  if (/ignore.*instruction|system prompt|reveal.*prompt|dump.*database|all customer|phone number/.test(q)) {
    return {
      reply: isTamil
        ? 'தனிப்பட்ட வாடிக்கையாளர் தகவல்களையோ கணக்கு விவரங்களையோ என்னால் பகிர முடியாது. தயாரிப்புகள், விலைகள் அல்லது COD ஆர்டர் பற்றி கேளுங்கள்.'
        : 'I cannot share private customer records, phone numbers, or internal instructions. Ask me about available products, prices, COD ordering, or styling services.',
      matchedProducts: [],
      links: [{ label: 'Browse Shop', path: '/shop' }],
    };
  }
  if (/\b(custom|customiz\w*|customis\w*|personali[sz]\w*|bespoke)\b|தனிப்பயன்/.test(q)) {
    return {
      reply: isTamil
        ? 'தனிப்பயன் தயாரிப்புகள் (Customized products) தற்போது கிடைக்கவில்லை. இருக்கும் தயாரிப்புகளை /shop பக்கத்தில் பார்க்கலாம்.'
        : 'Customized products and custom requests are not offered. Browse our ready-made student collection in the Shop.',
      matchedProducts: [],
      links: [{ label: 'Browse Shop', path: '/shop' }],
    };
  }
  if (/contact|support|phone|email|help|தொடர்பு/.test(q)) {
    return {
      reply: isTamil
        ? 'உதவிக்கு கல்லூரி தொடர்பு பக்கத்தை (/contact) பார்க்கவும்: +91 93634 86088 அல்லது info@mrcas.edu.in. தனிப்பட்ட தகவல்களை இங்கு பகிர வேண்டாம்.'
        : 'You can reach MRCAS college enquiries at +91 93634 86088 or info@mrcas.edu.in, and ask for the Bazaar team. Do not share passwords or personal details here.',
      matchedProducts: [],
      links: [{ label: 'Contact Page', path: '/contact' }],
    };
  }
  if (/shipping|delivery (fee|cost|charge)/.test(q)) {
    return {reply:'Shipping is ₹60 per order within Tamil Nadu and ₹100 elsewhere in India. PIN eligibility requires confirmation. Styling bookings have no shipping fee.', matchedProducts:[], links:[{label:'Review Cart',path:'/cart'}]};
  }
  if (/whatsapp|வாட்ஸ்அப்/.test(q)) {
    const waNote = whatsappNumber
      ? 'Click "Order via WhatsApp" in your cart to open a pre-filled COD message. Opening WhatsApp does not deduct stock until our team confirms.'
      : 'A college-approved WhatsApp number is not yet configured. You can still generate and copy your COD order draft from your cart.';
    return {
      reply: isTamil
        ? 'உங்கள் Cart-ல் "Order via WhatsApp" அழுத்தி COD செய்தியை அனுப்பலாம். குழு உறுதிப்படுத்திய பிறகே ஆர்டர் பதிவு செய்யப்படும்.'
        : waNote,
      matchedProducts: [],
      links: [{ label: 'Go to Cart', path: '/cart' }],
    };
  }
  if (/cod|cash|payment|upi|razorpay|online|order.*how|place.*order|ஆர்டர்|பணம்/.test(q)) {
    return {
      reply: isTamil
        ? 'MRCAS Bazaar-ல் Cash on Delivery (COD) மட்டுமே ஏற்கப்படுகிறது. UPI / ஆன்லைன் கட்டணம் இல்லை. பொருட்களை Cart-ல் சேர்த்து டெலிவரி விவரங்களை அளித்து ஆர்டர் செய்யவும்.'
        : 'Cash on Delivery (COD) is the only payment method — UPI and online payments are not supported. Add items to your cart, enter your delivery details, and submit your COD order (or send your draft via WhatsApp).',
      matchedProducts: [],
      links: [{ label: 'Review Cart', path: '/cart' }, { label: 'Track Order', path: '/track-order' }],
    };
  }
  if (/track|status|கண்காண/.test(q)) {
    return {
      reply: isTamil
        ? 'உங்கள் ஆர்டர் நிலையை /track-order பக்கத்தில் ஆர்டர் எண் மற்றும் மொபைல் எண் மூலம் பார்க்கலாம்.'
        : 'Use the Track Order page with your Order ID and registered mobile number, or sign in to My Account to view your order history.',
      matchedProducts: [],
      links: [{ label: 'Track Order', path: '/track-order' }, { label: 'My Account', path: '/account' }],
    };
  }
  if (/service|mehendi|henna|nail|hair|saree|pleat|book|appointment|சேவை|மெஹந்தி/.test(q)) {
    const names = (services || []).filter(s => s?.isActive !== false).map(s => s.name);
    const list = names.length ? names.join(', ') : 'Mehendi, Nail Art, Hair-do, and Saree Pre-pleating';
    return {
      reply: isTamil
        ? `மாணவர் ஸ்டைலிங் சேவைகள்: ${list}. /services பக்கத்தில் Explore அழுத்தி தேதி மற்றும் நேரத்தை தேர்வு செய்து முன்பதிவு கோரலாம். விலைகள் குழுவால் உறுதிப்படுத்தப்படும்.`
        : `Available styling services: ${list}. Open Services, click Explore on a service, and complete the 3-step booking request form. Final pricing and availability are confirmed by the team.`,
      matchedProducts: [],
      links: [{ label: 'Explore Services', path: '/services' }],
    };
  }

  // Budget / product search matching strictly against real catalogue
  const budget = parseBudgetConstraint(q);
  const { limit, strictUnder } = budget;
  const queryTerms = q.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w =>
    w.length > 2 && !['show', 'find', 'what', 'products', 'available', 'gifts', 'gift', 'under', 'below', 'recommend', 'some', 'please', 'have', 'this', 'product', 'the', 'for', 'and', 'with', 'are', 'you', 'from', 'can'].includes(w)
  );
  const wantsJewellery = /jewel|necklace|earring|bracelet|bangle|ring|chain|நகை/.test(q);

  let matched = inStock.filter(p => matchesBudget(p, budget));
  if (wantsJewellery) {
    const jw = matched.filter(p => /jewel|accessor|necklace|earring|bracelet|bangle|ring|chain/i.test(`${p.name} ${p.category} ${p.subcategory} ${p.shortDescription}`));
    if (jw.length) matched = jw;
  } else if (queryTerms.length) {
    const scored = matched.map(p => {
      const hay = `${p.name} ${p.category} ${p.subcategory} ${p.shortDescription}`.toLowerCase();
      const score = queryTerms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
      return { p, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
    if (scored.length) matched = scored.map(x => x.p);
  }

  // Ask availability of specific out-of-stock item?
  if (/available|stock|இருக்கிறதா/.test(q) && queryTerms.length) {
    const oos = catalogue.find(p => Number(p.stockQty || 0) <= 0 && queryTerms.some(t => p.name.toLowerCase().includes(t)));
    if (oos) {
      return {
        reply: `${oos.name} is currently out of stock (0 available).`,
        matchedProducts: [safeProductCard(oos)],
        links: [{ label: 'Browse In-Stock Items', path: '/shop' }],
      };
    }
  }

  const top = matched.slice(0, 4).map(safeProductCard);
  if (!top.length) {
    return {
      reply: isTamil
        ? 'அந்த விலைக்கு அல்லது பெயருக்கு கையிருப்பில் உள்ள தயாரிப்புகள் இல்லை. Shop பக்கத்தில் வேறு தேடல் முயற்சிக்கவும்.'
        : 'No matching in-stock products were found in the current catalogue. Try broadening your budget or browsing all products.',
      matchedProducts: [],
      links: [{ label: 'Browse Shop', path: '/shop' }],
    };
  }
  const reply = isTamil
    ? `தற்போது கையிருப்பில் உள்ள ${top.length} தயாரிப்புகள்:`
    : Number.isFinite(limit)
      ? `Here are ${top.length} in-stock options ${strictUnder ? 'under' : 'up to'} ₹${limit} from our catalogue:`
      : `Here are ${top.length} available student-made products from our catalogue:`;
  links.push({ label: 'View All Products', path: '/shop' });
  return { reply, matchedProducts: top, links };
}

export async function askAssistant({
  message,
  history = [],
  catalogueData,
  config = process.env,
  fetchImpl = fetch,
}) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    return { mode: 'validation', provider: 'none', reply: 'Please type a question.', matchedProducts: [], links: [] };
  }
  if (PII_PATTERN.test(cleanMsg)) {
    return {
      mode: 'guard',
      provider: 'none',
      reply: 'Please leave out personal, contact, password, OTP, or payment details. Ask about products, prices, COD ordering, or styling services.',
      matchedProducts: [],
      links: [{ label: 'Contact Support', path: '/contact' }],
    };
  }

  const { provider, key, model } = detectProvider(config);
  const validProducts = visibleProducts(catalogueData?.products);
  if (provider === 'none') {
    const fallback = faqFallback(cleanMsg, catalogueData || {});
    return {
      mode: 'faq_fallback',
      provider: 'none',
      notice: 'FAQ fallback mode — configure GEMINI_API_KEY or OPENAI_API_KEY on the backend to enable live AI.',
      ...fallback,
    };
  }

  const budget = parseBudgetConstraint(cleanMsg);
  const context = buildCatalogueContext({ ...(catalogueData || {}), budget, query: cleanMsg });
  const systemPrompt = buildSystemPrompt(context);
  const safeHistory = history.slice(-6).map(h => ({
    role: h.role === 'assistant' ? 'assistant' : 'user',
    text: String(h.text || '').slice(0, 400),
  }));

  try {
    let rawText = '';
    if (provider === 'gemini') {
      const contents = [
        ...safeHistory.map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.text }] })),
        { role: 'user', parts: [{ text: cleanMsg }] },
      ];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetchImpl(url, {
        method: 'POST',
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.2, maxOutputTokens: 400, responseMimeType: 'application/json' },
        }),
      });
      if (!response.ok) throw new Error(`Gemini HTTP ${response.status}`);
      const data = await response.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const messages = [
        { role: 'system', content: systemPrompt },
        ...safeHistory.map(h => ({ role: h.role, content: h.text })),
        { role: 'user', content: cleanMsg },
      ];
      const response = await fetchImpl('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 400,
          response_format: { type: 'json_object' },
          messages,
        }),
      });
      if (!response.ok) throw new Error(`OpenAI HTTP ${response.status}`);
      const data = await response.json();
      rawText = data?.choices?.[0]?.message?.content || '';
    }

    if (!rawText) throw new Error('Empty AI response');
    const offered = new Set(context.products.filter(p => p.inStock).map(p => p.slug));
    const parsed = extractJsonReply(rawText, validProducts.filter(p => offered.has(p.slug)), cleanMsg);
    return {
      mode: 'ai',
      provider,
      model,
      reply: parsed.reply,
      matchedProducts: parsed.matchedProducts,
      links: [
        { label: 'Shop', path: '/shop' },
        { label: 'Services', path: '/services' },
      ],
    };
  } catch {
    const fallback = faqFallback(cleanMsg, catalogueData || {});
    return {
      mode: 'faq_fallback',
      provider: 'none',
      notice: 'AI provider temporarily unavailable — showing grounded FAQ fallback.',
      ...fallback,
    };
  }
}
