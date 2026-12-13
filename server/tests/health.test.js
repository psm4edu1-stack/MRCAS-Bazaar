import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Phase 0 Backend Health & Security Foundation', () => {
  it('GET /api/v1/health returns structured status and database state', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.service).toBe('mrcas-bazaar-api');
    expect(res.body.paymentMode).toBe('upi_manual');
    expect(res.body.database).toBeDefined();
    expect(['not_configured', 'connected']).toContain(res.body.database.status);
    // Helmet security header verification
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('Unknown routes return standardized 404 JSON', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
  });
});
