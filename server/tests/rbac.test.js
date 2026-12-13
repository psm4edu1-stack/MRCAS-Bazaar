import { describe, expect, it } from 'vitest';
import { requireRole } from '../src/middleware/authorize.js';
import { authenticateAdmin } from '../src/middleware/authenticate.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('RBAC & Authentication Middleware Guards', () => {
  it('requireRole rejects unauthenticated requests with 401', () => {
    const req = {};
    const res = createMockRes();
    let nextCalled = false;

    requireRole('super_admin')(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(401);
  });

  it('requireRole rejects unauthorized department roles with 403', () => {
    const req = { admin: { id: '1', role: 'viscom_admin' } };
    const res = createMockRes();
    let nextCalled = false;

    requireRole('super_admin', 'accounts_admin')(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toContain('viscom_admin');
  });

  it('requireRole allows permitted roles to proceed', () => {
    const req = { admin: { id: '1', role: 'cdft_admin' } };
    const res = createMockRes();
    let nextCalled = false;

    requireRole('super_admin', 'cdft_admin')(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(true);
  });

  it('authenticateAdmin rejects requests cleanly when auth service is not configured or missing token', async () => {
    const req = { headers: {} };
    const res = createMockRes();
    let nextCalled = false;

    await authenticateAdmin(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(false);
    expect([401, 503]).toContain(res.statusCode);
  });
});
