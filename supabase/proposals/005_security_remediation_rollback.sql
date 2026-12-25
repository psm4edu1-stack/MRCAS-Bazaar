-- =============================================================================
-- MRCAS Bazaar — PROPOSAL ROLLBACK. DO NOT APPLY.
-- Companions: supabase/proposals/005_security_remediation.sql
-- Status: NOT EXECUTED. Restore only after an approved rollback decision.
--
-- Restores the original function bodies, the exact pre-005 ACL for the two
-- hardened SECURITY DEFINER functions, and the baseline RLS policy set that
-- proposal 005 changed. No rows are inserted, updated or deleted. Unchanged
-- objects (notably the RLS helper functions, which proposal 005 intentionally
-- did not alter) are not rewritten.
-- WARNING: this restores the insecure PUBLIC EXECUTE surface on the two
-- SECURITY DEFINER functions. It is a true rollback, not a safer alternative.
-- =============================================================================

BEGIN;

-- 1. Restore pre-005 function definitions -------------------------------------
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_yymm TEXT;
    v_seq INTEGER;
BEGIN
    v_yymm := TO_CHAR(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYMM');

    INSERT INTO public.order_counters (yymm, last_seq)
    VALUES (v_yymm, 1)
    ON CONFLICT (yymm) DO UPDATE
        SET last_seq = public.order_counters.last_seq + 1
    RETURNING last_seq INTO v_seq;

    RETURN 'MB-' || v_yymm || '-' || LPAD(v_seq::TEXT, 4, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.decrement_product_stock(p_product_id UUID, p_qty INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_updated INTEGER;
BEGIN
    UPDATE public.products
    SET stock_qty = stock_qty - p_qty
    WHERE id = p_product_id
      AND product_type = 'ready'
      AND stock_qty >= p_qty;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

-- Restore the exact pre-005 function ACL. Migration 004 created both functions
-- with no explicit GRANT/REVOKE, so the original ACL was default PUBLIC EXECUTE
-- with owner privileges implicit. Proposal 005 added explicit service_role
-- EXECUTE grants; remove those first, otherwise the rollback would leave both
-- PUBLIC and service_role ACL entries. Owner privileges are not modified.
REVOKE EXECUTE ON FUNCTION public.generate_order_number() FROM service_role;
REVOKE EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) FROM service_role;
GRANT EXECUTE ON FUNCTION public.generate_order_number() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INTEGER) TO PUBLIC;

-- Restore pre-005 table privileges on the internal counter table.
-- Supabase default privileges normally grant ALL to anon/authenticated/service_role.
GRANT ALL ON TABLE public.order_counters TO anon, authenticated, service_role;

-- 2. Restore pre-005 RLS policies ----------------------------------------------
-- Idempotency: each CREATE POLICY is preceded by DROP POLICY IF EXISTS for the
-- same baseline policy name, so a second rollback run does not fail.
DROP POLICY IF EXISTS "Super Admin and CDFT manage categories" ON public.categories;
DROP POLICY IF EXISTS "Authorized admins manage categories" ON public.categories;
CREATE POLICY "Authorized admins manage categories"
    ON public.categories FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'));

DROP POLICY IF EXISTS "Super Admin and CDFT manage products" ON public.products;
DROP POLICY IF EXISTS "Authorized admins manage products" ON public.products;
CREATE POLICY "Authorized admins manage products"
    ON public.products FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'));

-- Same-name baseline: this DROP also satisfies the exact-name idempotency rule.
DROP POLICY IF EXISTS "Authorized admins access orders" ON public.orders;
CREATE POLICY "Authorized admins access orders"
    ON public.orders FOR SELECT
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'));

-- Same-name baseline: this DROP also satisfies the exact-name idempotency rule.
DROP POLICY IF EXISTS "Authorized admins read order items" ON public.order_items;
CREATE POLICY "Authorized admins read order items"
    ON public.order_items FOR SELECT
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'));

DROP POLICY IF EXISTS "Super Admin and CDFT update orders" ON public.orders;
DROP POLICY IF EXISTS "Authorized admins update orders" ON public.orders;
CREATE POLICY "Authorized admins update orders"
    ON public.orders FOR UPDATE
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'));

DROP POLICY IF EXISTS "Super Admin and Marketing manage banners" ON public.banners;
DROP POLICY IF EXISTS "Marketing and Super Admin manage banners" ON public.banners;
CREATE POLICY "Marketing and Super Admin manage banners"
    ON public.banners FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'marketing_admin', 'viscom_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'marketing_admin', 'viscom_admin'));

DROP POLICY IF EXISTS "Super Admin and CDFT manage makers" ON public.makers;
DROP POLICY IF EXISTS "Authorized admins manage makers" ON public.makers;
CREATE POLICY "Authorized admins manage makers"
    ON public.makers FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'viscom_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'viscom_admin'));

DROP POLICY IF EXISTS "Accounts can read coupons" ON public.coupons;
DROP POLICY IF EXISTS "Accounts can read custom requests" ON public.custom_requests;

COMMIT;

-- Post-rollback verification: compare pg_policies and has_function_privilege()
-- output for the objects this script touches against the "Current behaviour"
-- section of docs/phase3a-security-remediation.md.
