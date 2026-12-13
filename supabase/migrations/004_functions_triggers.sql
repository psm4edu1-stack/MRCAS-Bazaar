-- MRCAS Bazaar - Database Functions & Triggers
-- Migration 004: updated_at triggers, atomic order numbers, stock helpers

-- 1. Automatic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'categories', 'makers', 'admin_users', 'products',
        'customers', 'coupons', 'orders', 'custom_requests',
        'service_bookings', 'banners'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
            tbl, tbl
        );
    END LOOP;
END;
$$;

-- 2. Atomic Order Number Generator (Format: MB-YYMM-0001)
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

-- 3. Safe Stock Decrement Helper (used in Phase 2 / order confirmation)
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
