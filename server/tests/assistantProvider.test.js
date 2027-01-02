import { describe, expect, it, vi } from 'vitest';
import { askAssistant, faqFallback } from '../src/services/aiAssistant.js';
import { bookable } from '../src/store/slots.js';

it('limits service navigation to verified active appointments and honours the global gate', () => {
  const service = { id:'nail', name:'Nail Art', isActive:true, startingPrice:250, priceApproved:true,
    durationApproved:true, durationMinutes:45, availability:{days:[1],opens:'10:00',closes:'14:00'} };
  expect(bookable(service)).toBe(true);
  for (const change of [{demo:true},{priceApproved:false},{durationApproved:false},{availability:null},{isActive:false}])
    expect(bookable({...service,...change})).toBe(false);
  const data={services:[{...service,bookable:true}],bookingsEnabled:true};
  const reply=faqFallback('Can I book Nail Art tomorrow?',data);
  expect(reply.links[0].path).toBe('/services?book=nail');
  expect(reply.reply).toMatch(/250.*45 min/);
  expect(faqFallback('Nail Art',{...data,bookingsEnabled:false}).reply).toContain('closed');
  expect(faqFallback('Mehendi booking epdi panrathu?',data).reply).not.toContain('Nail Art');
});

it('uses exact category terms, inclusive Tanglish budgets and approved rates only',()=>{
  const products=['Bracelet','Necklace'].map((name,i)=>({name,slug:name,status:'active',stockQty:1,category:'Accessories',price:150+i}));
  expect(faqFallback('Enaku bracelet venum',{products}).matchedProducts.map(p=>p.name)).toEqual(['Bracelet']);
  expect(faqFallback('150 budget la enna products iruku?',{products}).matchedProducts).toHaveLength(1);
  expect(faqFallback('Delivery cost?',{}).reply).not.toContain('₹');
  expect(faqFallback('Delivery cost?',{rates:{tamilNadu:5000,restOfIndia:9000}}).reply).toMatch(/₹50.*₹90/);
  expect(faqFallback('Can I return this?',{}).links[0].path).toBe('/policies');
});

const ask = fetchImpl => askAssistant({
  message: 'COD irukka?', config: { GEMINI_API_KEY: 'test-only' },
  catalogueData: { checkoutEnabled: false }, fetchImpl,
});

describe('Gemini failure handling', () => {
  it.each([[400, 'configuration'], [403, 'configuration'], [404, 'configuration'], [429, 'limit'], [503, 'unavailable']])(
    'handles HTTP %i', async (status, notice) => {
      const fetchImpl = vi.fn(async () => Response.json({ error: { message: 'private details' } }, { status }));
      const result = await ask(fetchImpl);
      expect(result.mode).toBe('faq_fallback');
      expect(result.notice).toContain(notice);
      expect(JSON.stringify(result)).not.toContain('private details');
      expect(fetchImpl).toHaveBeenCalledTimes(status === 503 ? 2 : 1);
    });
  it('recovers from a network error and joins response parts', async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [
        { thought: true, text: 'ignore' }, { text: '{"topic":"payment",' },
        { text: '"recommendedSlugs":[],"language":"Tanglish"}' },
      ] } }] }));
    expect(await ask(fetchImpl)).toMatchObject({ mode: 'ai', reply: expect.stringContaining('Ippo COD') });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
  it('rejects malformed generation and blocked responses', async () => {
    for (const candidate of [{ content: { parts: [{ text: 'invented' }] } }, { finishReason: 'SAFETY' }]) {
      expect((await ask(async () => Response.json({ candidates: [candidate] }))).mode).toBe('faq_fallback');
    }
  });
  it('stops on timeout', async () => {
    const fetchImpl = vi.fn(async () => { throw new DOMException('timeout', 'TimeoutError'); });
    expect((await ask(fetchImpl)).mode).toBe('faq_fallback');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
