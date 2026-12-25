import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { signDemoToken, verifyDemoToken } from '../src/utils/demoToken.js';
import { ALL_ADMIN_ROLES, PERMISSIONS, ROLE_META } from '../src/config/roles.js';

describe('Phase 2 Foundation — environment and auth guards', () => {
  it('keeps demo mode confined to non-production environments', () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.isProduction).toBe(false);
    expect(env.allowDemo).toBe(true);
    expect(env.authMode).toBe('demo');
    expect(env.dataMode).toBe('demo_store');
  });

  it('issues and verifies demo tokens with tamper and mode checks', () => {
    const token = signDemoToken({ id: 'adm-test', email: 'test@mrcas.edu.in' }, 1);
    const decoded = verifyDemoToken(token);

    expect(decoded.sub).toBe('adm-test');
    expect(decoded.mode).toBe('demo');
    expect(verifyDemoToken(`${token}tampered`)).toBeNull();
    expect(verifyDemoToken('not-a-token')).toBeNull();
  });

  it('keeps the role catalog and permission matrix internally consistent', () => {
    expect(ALL_ADMIN_ROLES).toHaveLength(5);
    expect(Object.keys(ROLE_META).sort()).toEqual([...ALL_ADMIN_ROLES].sort());

    for (const [permission, roles] of Object.entries(PERMISSIONS)) {
      expect(roles.length, `${permission} must not be empty`).toBeGreaterThan(0);
      for (const role of roles) {
        expect(ALL_ADMIN_ROLES, `${permission} references unknown role ${role}`).toContain(role);
      }
    }
  });
});
