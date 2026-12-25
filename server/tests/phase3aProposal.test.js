import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '../src/config/roles.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readSql = (relativePath) => readFileSync(path.join(ROOT, relativePath), 'utf8');

const proposal = readSql('supabase/proposals/005_security_remediation.sql');
const rollback = readSql('supabase/proposals/005_security_remediation_rollback.sql');
const migration004 = readSql('supabase/migrations/004_functions_triggers.sql');

const stripComments = (sql) => sql.replace(/--.*$/gm, '');
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function functionBlock(sql, signaturePattern) {
  const match = stripComments(sql).match(
    new RegExp(`CREATE OR REPLACE FUNCTION public\\.${signaturePattern}[\\s\\S]*?\\$\\$;`, 'i')
  );
  return match?.[0] ?? '';
}

function policyBlock(sql, name) {
  const match = stripComments(sql).match(
    new RegExp(`CREATE POLICY "${escapeRegex(name)}"[\\s\\S]*?;`, 'i')
  );
  return match?.[0] ?? '';
}

function rolesIn(block) {
  return [...new Set([...block.matchAll(/'([a-z_]+_admin)'/g)].map((match) => match[1]))].sort();
}

const sorted = (roles) => [...roles].sort();

const PROPOSAL_POLICY_NAMES = [
  'Super Admin and CDFT manage categories',
  'Super Admin and CDFT manage products',
  'Authorized admins access orders',
  'Authorized admins read order items',
  'Super Admin and CDFT update orders',
  'Super Admin and Marketing manage banners',
  'Super Admin and CDFT manage makers',
  'Accounts can read coupons',
  'Accounts can read custom requests',
];

const ROLLBACK_BASELINE_POLICY_NAMES = [
  'Authorized admins manage categories',
  'Authorized admins manage products',
  'Authorized admins access orders',
  'Authorized admins read order items',
  'Authorized admins update orders',
  'Marketing and Super Admin manage banners',
  'Authorized admins manage makers',
];

function policyCreateStatements(strippedSql) {
  return [...strippedSql.matchAll(/CREATE\s+POLICY\s+"([^"]+)"[\s\S]*?;/gi)].map((match) => ({
    name: match[1],
    index: match.index,
  }));
}

function hasPrecedingExactDrop(strippedSql, name, beforeIndex) {
  const prefix = strippedSql.slice(0, beforeIndex);
  const dropPattern = new RegExp(
    `DROP\\s+POLICY\\s+IF\\s+EXISTS\\s+"${escapeRegex(name)}"\\s+ON\\s+`,
    'i'
  );
  return dropPattern.test(prefix);
}

function hardenedFunctionAclStatements(sql) {
  return [
    ...stripComments(sql).matchAll(
      /\b(?:GRANT|REVOKE)\s+[^;]+?\s+ON\s+FUNCTION\s+public\.(?:generate_order_number\(\)|decrement_product_stock\(UUID, INTEGER\))[^;]*;/gi
    ),
  ].map((match) => match[0].replace(/\s+/g, ' ').trim());
}

describe('Phase 3A — proposed SQL static verification (no database connection)', () => {
  it('marks both SQL files as unapplied proposals', () => {
    expect(proposal).toContain('PROPOSAL ONLY. DO NOT APPLY.');
    expect(proposal).toContain('Status: NOT EXECUTED.');
    expect(rollback).toContain('PROPOSAL ROLLBACK. DO NOT APPLY.');
    expect(rollback).toContain('Status: NOT EXECUTED.');
  });

  it('wraps changes in one transaction and performs no destructive data operations', () => {
    const sql = stripComments(proposal);
    expect(sql).toMatch(/^BEGIN;/m);
    expect(sql).toMatch(/^COMMIT;/m);
    expect(sql).not.toMatch(/\bDROP\s+TABLE\b/i);
    expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(sql).not.toMatch(/\bDROP\s+COLUMN\b/i);
    expect(sql).not.toMatch(/\bALTER\s+COLUMN\b[\s\S]*?\bTYPE\b/i);
    expect((sql.match(/CREATE OR REPLACE FUNCTION/g) ?? []).length).toBe(2);
  });

  it('hardens both SECURITY DEFINER functions and restricts EXECUTE to service_role', () => {
    const orderFn = functionBlock(proposal, 'generate_order_number\\(\\)');
    const stockFn = functionBlock(proposal, 'decrement_product_stock\\(');

    for (const [name, block] of [
      ['generate_order_number()', orderFn],
      ['decrement_product_stock(uuid,int)', stockFn],
    ]) {
      expect(block, `${name} block missing`).not.toBe('');
      expect(block, `${name} must stay DEFINER`).toMatch(/SECURITY DEFINER/);
      expect(block, `${name} must use empty search_path`).toMatch(/SET search_path = ''/);
    }

    expect(proposal).toContain('REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC;');
    expect(proposal).toContain(
      'REVOKE ALL ON FUNCTION public.generate_order_number() FROM anon, authenticated;'
    );
    expect(proposal).toContain('GRANT EXECUTE ON FUNCTION public.generate_order_number() TO service_role;');
    expect(proposal).toContain(
      'REVOKE ALL ON FUNCTION public.decrement_product_stock(UUID, INTEGER) FROM PUBLIC;'
    );
    expect(proposal).toContain(
      'REVOKE ALL ON FUNCTION public.decrement_product_stock(UUID, INTEGER) FROM anon, authenticated;'
    );
    expect(proposal).toContain(
      'GRANT EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) TO service_role;'
    );
  });

  it('validates quantity and uses fully qualified built-ins', () => {
    const orderFn = functionBlock(proposal, 'generate_order_number\\(\\)');
    const stockFn = functionBlock(proposal, 'decrement_product_stock\\(');

    expect(orderFn).toContain('pg_catalog.to_char(pg_catalog.now()');
    expect(orderFn).toContain('pg_catalog.lpad(');
    const withoutQualifiedBuiltins = orderFn.replace(/pg_catalog\.(to_char|now|lpad)\(/gi, '');
    expect(withoutQualifiedBuiltins).not.toMatch(/\b(TO_CHAR|NOW|LPAD)\(/i);

    expect(stockFn).toContain('p_product_id IS NULL OR p_qty IS NULL OR p_qty <= 0');
    expect(stockFn).toContain('RETURN false;');
    expect(stockFn).toContain('stock_qty >= p_qty');
  });

  it('does not change RLS helper-function ACLs (PUBLIC EXECUTE from migration 002 remains)', () => {
    const stripped = stripComments(proposal);
    expect(stripped).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.current_admin_role/i);
    expect(stripped).not.toMatch(/REVOKE\s+.*\s+ON\s+FUNCTION\s+public\.current_admin_role/i);
    expect(stripped).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.is_active_admin/i);
    expect(stripped).not.toMatch(/REVOKE\s+.*\s+ON\s+FUNCTION\s+public\.is_active_admin/i);

    // RLS still depends on these helpers, but their default PUBLIC EXECUTE from
    // migration 002 already provides the required effective permission.
    expect(proposal).toContain('must remain executable because RLS policies evaluate them');
    expect(rollback).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.current_admin_role/i);
    expect(rollback).not.toMatch(/REVOKE\s+.*\s+ON\s+FUNCTION\s+public\.current_admin_role/i);
    expect(rollback).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.is_active_admin/i);
    expect(rollback).not.toMatch(/REVOKE\s+.*\s+ON\s+FUNCTION\s+public\.is_active_admin/i);
  });

  it('removes client table grants from the internal order counter', () => {
    expect(proposal).toContain('REVOKE ALL ON TABLE public.order_counters FROM anon, authenticated;');
    expect(proposal).toContain('GRANT ALL ON TABLE public.order_counters TO service_role;');
  });

  it('drops every replaced policy before recreating it', () => {
    const replacements = [
      ['Authorized admins manage categories', 'Super Admin and CDFT manage categories'],
      ['Authorized admins manage products', 'Super Admin and CDFT manage products'],
      ['Authorized admins access orders', 'Authorized admins access orders'],
      ['Authorized admins read order items', 'Authorized admins read order items'],
      ['Authorized admins update orders', 'Super Admin and CDFT update orders'],
      ['Marketing and Super Admin manage banners', 'Super Admin and Marketing manage banners'],
      ['Authorized admins manage makers', 'Super Admin and CDFT manage makers'],
    ];

    for (const [oldName, newName] of replacements) {
      expect(proposal, `missing DROP for ${oldName}`).toContain(
        `DROP POLICY IF EXISTS "${oldName}"`
      );
      expect(proposal, `missing CREATE for ${newName}`).toContain(`CREATE POLICY "${newName}"`);
      expect(policyBlock(proposal, newName), `${newName} must exclude anon`).toContain(
        'TO authenticated'
      );
    }
  });

  it('is idempotent for policy names in both proposal and rollback', () => {
    expect(PROPOSAL_POLICY_NAMES).toHaveLength(9);
    for (const name of PROPOSAL_POLICY_NAMES) {
      expect(proposal, `proposal missing exact-name DROP for ${name}`).toContain(
        `DROP POLICY IF EXISTS "${name}"`
      );
      expect(proposal, `proposal missing CREATE for ${name}`).toContain(
        `CREATE POLICY "${name}"`
      );
    }

    for (const name of ROLLBACK_BASELINE_POLICY_NAMES) {
      expect(rollback, `rollback missing exact-name DROP for ${name}`).toContain(
        `DROP POLICY IF EXISTS "${name}"`
      );
    }

    for (const [label, sql] of [
      ['proposal', proposal],
      ['rollback', rollback],
    ]) {
      const stripped = stripComments(sql);
      const creates = policyCreateStatements(stripped);
      expect(creates.length, `${label} should contain policy CREATE statements`).toBeGreaterThan(0);

      for (const { name, index } of creates) {
        expect(
          hasPrecedingExactDrop(stripped, name, index),
          `${label}: CREATE POLICY "${name}" must be preceded by DROP POLICY IF EXISTS for the same name`
        ).toBe(true);
      }
    }
  });

  it('aligns product and category writes with Express RBAC', () => {
    const category = policyBlock(proposal, 'Super Admin and CDFT manage categories');
    const product = policyBlock(proposal, 'Super Admin and CDFT manage products');

    expect(rolesIn(category)).toEqual(sorted(PERMISSIONS.MANAGE_CATEGORIES));
    expect(rolesIn(product)).toEqual(sorted(PERMISSIONS.CREATE_PRODUCT));
    expect(category).not.toContain('marketing_admin');
    expect(product).not.toContain('marketing_admin');
  });

  it('aligns order visibility and direct order updates with Express RBAC', () => {
    const access = policyBlock(proposal, 'Authorized admins access orders');
    const items = policyBlock(proposal, 'Authorized admins read order items');
    const update = policyBlock(proposal, 'Super Admin and CDFT update orders');

    expect(rolesIn(access)).toEqual(sorted(PERMISSIONS.VIEW_ORDERS));
    expect(rolesIn(items)).toEqual(sorted(PERMISSIONS.VIEW_ORDERS));
    expect(rolesIn(update)).toEqual(sorted(PERMISSIONS.UPDATE_ORDER_FULFILMENT));
    expect(access).not.toContain('marketing_admin');
    expect(items).not.toContain('marketing_admin');
    expect(update).not.toContain('accounts_admin');
  });

  it('narrows VisCom direct writes and adds Accounts read-only policies', () => {
    const banner = policyBlock(proposal, 'Super Admin and Marketing manage banners');
    const maker = policyBlock(proposal, 'Super Admin and CDFT manage makers');
    const coupons = policyBlock(proposal, 'Accounts can read coupons');
    const requests = policyBlock(proposal, 'Accounts can read custom requests');

    expect(banner).not.toContain('viscom_admin');
    expect(maker).not.toContain('viscom_admin');
    expect(rolesIn(coupons)).toEqual(sorted(PERMISSIONS.VIEW_COUPON_STATS));
    expect(rolesIn(requests)).toEqual(sorted(PERMISSIONS.VIEW_CUSTOM_ADVANCES));
    expect(coupons).toContain('FOR SELECT');
    expect(requests).toContain('FOR SELECT');
    expect(coupons).not.toContain('WITH CHECK');
    expect(requests).not.toContain('WITH CHECK');
  });

  it('documents intentional backend-only column-scoped Express permissions', () => {
    expect(PERMISSIONS.MANAGE_BANNERS).toContain('viscom_admin');
    expect(PERMISSIONS.MANAGE_MAKERS).toContain('viscom_admin');
    expect(PERMISSIONS.UPDATE_ORDER_PAYMENT).toContain('accounts_admin');
    expect(PERMISSIONS.MANAGE_SEO_BESTSELLER).toContain('marketing_admin');
    expect(proposal).toContain('RLS cannot express column-level role differences');
  });

  it('provides a symmetric rollback of functions, grants and policies', () => {
    const orderFn = functionBlock(rollback, 'generate_order_number\\(\\)');
    const stockFn = functionBlock(rollback, 'decrement_product_stock\\(');

    expect(orderFn).toContain('SET search_path = public');
    expect(stockFn).toContain('SET search_path = public');
    expect(stockFn).not.toContain('p_qty <= 0');
    expect(rollback).toContain('GRANT EXECUTE ON FUNCTION public.generate_order_number() TO PUBLIC;');
    expect(rollback).toContain(
      'GRANT EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) TO PUBLIC;'
    );
    expect(rollback).toContain('GRANT ALL ON TABLE public.order_counters TO anon, authenticated, service_role;');

    // Exact ACL restoration: migration 004 had no explicit function ACLs, so the
    // baseline was default PUBLIC EXECUTE plus implicit owner privileges. The
    // rollback must remove proposal 005's explicit service_role grants before
    // restoring PUBLIC, and must never touch owner privileges.
    expect(hardenedFunctionAclStatements(migration004)).toEqual([]);
    expect(hardenedFunctionAclStatements(rollback)).toEqual([
      'REVOKE EXECUTE ON FUNCTION public.generate_order_number() FROM service_role;',
      'REVOKE EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) FROM service_role;',
      'GRANT EXECUTE ON FUNCTION public.generate_order_number() TO PUBLIC;',
      'GRANT EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) TO PUBLIC;',
    ]);
    expect(stripComments(rollback)).not.toMatch(
      /\bALTER\s+FUNCTION\s+public\.(?:generate_order_number\(\)|decrement_product_stock\(UUID, INTEGER\))\s+OWNER\s+TO\b/i
    );

    for (const name of [
      'Super Admin and CDFT manage categories',
      'Super Admin and CDFT manage products',
      'Super Admin and CDFT update orders',
      'Super Admin and Marketing manage banners',
      'Super Admin and CDFT manage makers',
      'Accounts can read coupons',
      'Accounts can read custom requests',
    ]) {
      expect(rollback, `rollback missing DROP for ${name}`).toContain(`DROP POLICY IF EXISTS "${name}"`);
    }

    expect(rolesIn(policyBlock(rollback, 'Authorized admins manage products'))).toEqual(
      sorted(['super_admin', 'cdft_admin', 'marketing_admin'])
    );
    expect(rolesIn(policyBlock(rollback, 'Authorized admins access orders'))).toEqual(
      sorted(['super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'])
    );
  });
});
