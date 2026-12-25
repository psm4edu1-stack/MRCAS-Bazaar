-- =============================================================================
-- MRCAS Bazaar — PROPOSAL ONLY. DO NOT APPLY.
-- File: supabase/proposals/005_security_remediation.sql
-- Status: NOT EXECUTED. Requires explicit approval before Phase 3B.
-- Target: Supabase PostgreSQL (public schema)
-- Applies after migrations 001–004. Never run against production data without
-- a verified backup, reviewed rollback, and an approved change window.
--
-- Preserves all existing rows. No DROP TABLE, TRUNCATE, DELETE, or column/type
-- changes. Only function definitions, EXECUTE grants, table grants, and
-- RLS policy definitions are changed.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- PRIORITY 1 — SECURITY DEFINER function hardening
-- -----------------------------------------------------------------------------
-- Current risk: both functions are SECURITY DEFINER and inherit PostgreSQL's
-- default EXECUTE privilege for PUBLIC. Any anon/authenticated client holding
-- the public anon key could call them directly, increment order counters, or
-- call the stock helper with a negative quantity to *increase* stock.
--
-- Fix:
--   1. Recreate with an empty search_path and fully qualified references so a
--      caller cannot shadow objects via a writable schema.
--   2. Add a strict p_qty > 0 guard.
--   3. Revoke PUBLIC/anon/authenticated EXECUTE; grant only to service_role.
--
-- Note: current_admin_role() and is_active_admin() are deliberately NOT
-- restricted — they are referenced inside RLS policy expressions evaluated as
-- the querying user, so anon and authenticated must retain EXECUTE on them.

-- 1a. Atomic order number generator --------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_yymm TEXT;
    v_seq  INTEGER;
BEGIN
    v_yymm := pg_catalog.to_char(pg_catalog.now() AT TIME ZONE 'Asia/Kolkata', 'YYMM');

    INSERT INTO public.order_counters (yymm, last_seq)
    VALUES (v_yymm, 1)
    ON CONFLICT (yymm) DO UPDATE
        SET last_seq = public.order_counters.last_seq + 1
    RETURNING last_seq INTO v_seq;

    RETURN 'MB-' || v_yymm || '-' || pg_catalog.lpad(v_seq::TEXT, 4, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_order_number() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_order_number() TO service_role;

-- 1b. Safe stock decrement -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.decrement_product_stock(p_product_id UUID, p_qty INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_updated INTEGER;
BEGIN
    -- Reject NULL, zero and negative quantities. A negative qty would otherwise
    -- ADD stock, which is privilege escalation over inventory state.
    IF p_product_id IS NULL OR p_qty IS NULL OR p_qty <= 0 THEN
        RETURN false;
    END IF;

    UPDATE public.products
    SET stock_qty = stock_qty - p_qty
    WHERE id = p_product_id
      AND product_type = 'ready'
      AND stock_qty >= p_qty;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.decrement_product_stock(UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.decrement_product_stock(UUID, INTEGER) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) TO service_role;

-- 1c. RLS helper functions remain callable by policy evaluators ---------------
-- No GRANT/REVOKE needed: migration 002 left the default PUBLIC EXECUTE
-- privilege intact, and this proposal does not revoke it. The helper functions
-- must remain executable because RLS policies evaluate them as the querying user.

-- 1d. Internal counter table: remove client-level privileges -------------------
-- RLS is already enabled with no policies, so clients are denied by RLS; this
-- removes the underlying table grant as defense in depth. No rows are touched.
REVOKE ALL ON TABLE public.order_counters FROM anon, authenticated;
GRANT ALL ON TABLE public.order_counters TO service_role;

-- -----------------------------------------------------------------------------
-- PRIORITY 2 — Align RLS with Express RBAC
-- -----------------------------------------------------------------------------
-- Express RBAC is the primary authorization layer for API calls (service_role
-- bypasses RLS). These policies are the second layer that constrains any
-- direct client query using the anon key. Public read policies are unchanged.
--
-- Column-scoped admin operations (VisCom image/alt-text, Marketing SEO fields,
-- Accounts advance-only custom request edits) remain backend-only: PostgreSQL
-- RLS cannot express column-level role differences, so the service_role API is
-- the sole writer and Express enforces those finer rules.
--
-- Idempotency: every CREATE POLICY below is preceded by DROP POLICY IF EXISTS
-- for the same policy name, so re-running this proposal does not fail on a
-- policy left by a previous execution.

-- 2a. Categories: remove marketing_admin row write access ----------------------
-- Current: super_admin, cdft_admin, marketing_admin
-- Express: MANAGE_CATEGORIES = super_admin, cdft_admin
DROP POLICY IF EXISTS "Authorized admins manage categories" ON public.categories;
DROP POLICY IF EXISTS "Super Admin and CDFT manage categories" ON public.categories;
CREATE POLICY "Super Admin and CDFT manage categories"
    ON public.categories FOR ALL TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

-- 2b. Products: remove marketing_admin row write access ------------------------
-- Current: super_admin, cdft_admin, marketing_admin
-- Express: CREATE/EDIT/pricing/inventory = super_admin, cdft_admin;
--          SEO/bestseller = super_admin, marketing_admin (backend service_role only);
--          media = super_admin, viscom_admin (backend service_role only).
DROP POLICY IF EXISTS "Authorized admins manage products" ON public.products;
DROP POLICY IF EXISTS "Super Admin and CDFT manage products" ON public.products;
CREATE POLICY "Super Admin and CDFT manage products"
    ON public.products FOR ALL TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

-- 2c. Orders: remove marketing_admin from order visibility ---------------------
-- Current: super_admin, cdft_admin, accounts_admin, marketing_admin
-- Express: VIEW_ORDERS = super_admin, cdft_admin, accounts_admin;
--          marketing gets anonymised aggregates only via /admin/customers.
-- Same-name replacement: this DROP also satisfies the exact-name idempotency rule.
DROP POLICY IF EXISTS "Authorized admins access orders" ON public.orders;
CREATE POLICY "Authorized admins access orders"
    ON public.orders FOR SELECT TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'));

-- 2d. Order items: remove marketing_admin from line-item visibility -----------
-- Same-name replacement: this DROP also satisfies the exact-name idempotency rule.
DROP POLICY IF EXISTS "Authorized admins read order items" ON public.order_items;
CREATE POLICY "Authorized admins read order items"
    ON public.order_items FOR SELECT TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'));

-- 2e. Orders UPDATE: restrict direct writes to fulfilment roles ----------------
-- Current: super_admin, cdft_admin, accounts_admin (union of Express fulfilment
-- and payment permissions). RLS cannot tell which column changed, so an
-- accounts_admin using the anon key could alter order_status. Express restricts
-- Accounts to payment status only, through the backend service_role.
DROP POLICY IF EXISTS "Authorized admins update orders" ON public.orders;
DROP POLICY IF EXISTS "Super Admin and CDFT update orders" ON public.orders;
CREATE POLICY "Super Admin and CDFT update orders"
    ON public.orders FOR UPDATE TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

-- 2f. Banners: VisCom may only change image/alt text in Express ---------------
-- RLS cannot express that column distinction, so direct row writes are limited
-- to super_admin + marketing_admin; VisCom media edits go through the backend.
DROP POLICY IF EXISTS "Marketing and Super Admin manage banners" ON public.banners;
DROP POLICY IF EXISTS "Super Admin and Marketing manage banners" ON public.banners;
CREATE POLICY "Super Admin and Marketing manage banners"
    ON public.banners FOR ALL TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'marketing_admin'));

-- 2g. Makers: VisCom may only change photoUrl in Express ----------------------
DROP POLICY IF EXISTS "Authorized admins manage makers" ON public.makers;
DROP POLICY IF EXISTS "Super Admin and CDFT manage makers" ON public.makers;
CREATE POLICY "Super Admin and CDFT manage makers"
    ON public.makers FOR ALL TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

-- 2h. Coupons: allow Accounts read (Express VIEW_COUPON_STATS) -----------------
-- Existing FOR ALL policy covers super_admin/marketing_admin writes; this
-- SELECT-only policy adds accounts_admin without granting coupon writes.
DROP POLICY IF EXISTS "Accounts can read coupons" ON public.coupons;
CREATE POLICY "Accounts can read coupons"
    ON public.coupons FOR SELECT TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'marketing_admin', 'accounts_admin'));

-- 2i. Custom requests: allow Accounts read (Express VIEW_CUSTOM_ADVANCES) -----
-- Accounts may track advances but may not edit quotes/status except through
-- the narrowed backend handler.
DROP POLICY IF EXISTS "Accounts can read custom requests" ON public.custom_requests;
CREATE POLICY "Accounts can read custom requests"
    ON public.custom_requests FOR SELECT TO authenticated
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'));

-- 2j. Unchanged-but-reviewed policies -----------------------------------------
-- customers: SELECT super_admin, cdft_admin, accounts_admin — matches Express.
-- product_media writes: super_admin, viscom_admin — matches MANAGE_MEDIA.
-- product_credits writes: super_admin, cdft_admin, viscom_admin — matches.
-- reviews writes: super_admin, marketing_admin — matches MODERATE_REVIEWS.
-- coupons writes: super_admin, marketing_admin — matches MANAGE_COUPONS.
-- custom_requests / service_bookings / blocked_dates writes: super_admin,
--   cdft_admin — matches Express.
-- admin_users: self-read or super_admin; writes super_admin only — matches.
-- audit_logs: super_admin, accounts_admin read; writes service_role only.
-- Public SELECT policies (active/approved/consented/blocked_dates) unchanged.
-- Storage policies unchanged (private custom-references upload gap remains).

COMMIT;

-- =============================================================================
-- POST-MIGRATION VERIFICATION (run manually in Phase 3B, not part of this file)
-- See docs/database-migration-review.md section "Security tests".
-- =============================================================================
