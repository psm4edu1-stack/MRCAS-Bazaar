import { setTimeout as wait } from 'node:timers/promises';

export const GEMINI_TIMEOUT_MS = 20000;
export const topics = ['products', 'availability', 'services', 'payment', 'delivery',
  'tracking', 'whatsapp', 'contact', 'custom', 'policies', 'details', 'other'];

export class GeminiFailure extends Error {
  constructor(kind, status, reason) {
    super(kind);
    this.kind = kind;
    this.status = status;
    this.reason = reason;
  }
}

export async function generate({ model, key, contents, systemPrompt, fetchImpl }) {
  // Both attempts, body reads and backoff share one deadline under the UI's 25s limit.
  const signal = AbortSignal.timeout(GEMINI_TIMEOUT_MS);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] }, contents,
    generationConfig: {
      temperature: 0.2, maxOutputTokens: 1024, responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT', required: ['topic', 'language', 'recommendedSlugs'],
        properties: {
          topic: { type: 'STRING', enum: topics },
          language: { type: 'STRING', enum: ['English', 'Tamil', 'Tanglish'] },
          recommendedSlugs: { type: 'ARRAY', items: { type: 'STRING' }, maxItems: 4 },
        },
      },
    },
  });
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetchImpl(url, {
        method: 'POST', signal, body, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      });
      const { status } = response;
      let data;
      try { data = await response.json(); } catch {
        if (response.ok) throw new GeminiFailure('invalid_response', status);
      }
      if (!response.ok) {
        const details = Array.isArray(data?.error?.details) ? data.error.details : [];
        const reason = details.find(d => d?.reason)?.reason;
        const retry = response.headers?.get('retry-after') ?? details.find(d => d?.retryDelay)?.retryDelay?.replace(/s$/, '');
        const delay = retry == null ? 350 : Number(retry) * 1000;
        const transient = [408, 500, 502, 503, 504].includes(status) || (status === 429 && retry != null);
        if (!attempt && transient && delay >= 0 && delay <= 2000) {
          await wait(Math.max(250, delay), undefined, { signal });
          continue;
        }
        const kind = status === 429 ? 'quota' : [400, 401, 403, 404].includes(status) ? 'configuration' : 'unavailable';
        throw new GeminiFailure(kind, status, ['API_KEY_INVALID', 'API_KEY_SERVICE_BLOCKED',
          'API_KEY_IP_ADDRESS_BLOCKED', 'SERVICE_DISABLED', 'API_KEY_HTTP_REFERRER_BLOCKED'].includes(reason) ? reason : undefined);
      }
      const candidate = data?.candidates?.[0];
      if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
        throw new GeminiFailure(candidate.finishReason === 'MAX_TOKENS' ? 'truncated' : 'blocked', status);
      }
      const parts = candidate?.content?.parts;
      const text = Array.isArray(parts) && parts.filter(p => !p.thought).map(p => p.text).join('');
      if (!text) throw new GeminiFailure('empty_response', status);
      return text;
    } catch (error) {
      if (signal.aborted || error.name === 'TimeoutError') throw new GeminiFailure('timeout');
      if (error instanceof GeminiFailure) throw error;
      if (attempt || !(error instanceof TypeError)) throw new GeminiFailure('network');
      await wait(350, undefined, { signal });
    }
  }
}
