-- MRCAS Bazaar - Row-Level Security (RLS) Policies
-- Migration 002: Defense-in-depth database authorization
--
-- Note: The Express backend communicates via service_role ONLY after validating
-- JWT + admin role. Direct client queries (using the public anon key) are
-- strictly limited by these policies. Public users can NEVER self-assign admin roles.

-- Helper functions (SECURITY DEFINER avoids recursive RLS lookups on admin_users)
CREATE OR REPLACE FUNCTION public.current_admin_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role
    FROM public.admin_users
    WHERE id = auth.uid()
      AND is_active = true
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admin_users
        WHERE id = auth.uid()
          AND is_active = true
    );
$$;

-- Enable RLS on all tables
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.makers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_counters ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- PUBLIC STOREFRONT READ POLICIES (Published & Consented Data Only)
-- =========================================================================

CREATE POLICY "Public can read active categories"
    ON public.categories FOR SELECT
    USING (is_active = true OR public.is_active_admin());

CREATE POLICY "Public can read active products"
    ON public.products FOR SELECT
    USING (status = 'active' OR public.is_active_admin());

CREATE POLICY "Public can read media of active products"
    ON public.product_media FOR SELECT
    USING (
        public.is_active_admin()
        OR EXISTS (
            SELECT 1 FROM public.products p
            WHERE p.id = product_id AND p.status = 'active'
        )
    );

CREATE POLICY "Public can read consented makers"
    ON public.makers FOR SELECT
    USING (consent_given = true OR public.is_active_admin());

CREATE POLICY "Public can read credits of active products and consented makers"
    ON public.product_credits FOR SELECT
    USING (
        public.is_active_admin()
        OR (
            EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.status = 'active')
            AND EXISTS (SELECT 1 FROM public.makers m WHERE m.id = maker_id AND m.consent_given = true)
        )
    );

CREATE POLICY "Public can read approved reviews"
    ON public.reviews FOR SELECT
    USING (approved = true OR public.current_admin_role() IN ('super_admin', 'marketing_admin'));

CREATE POLICY "Public can read active banners"
    ON public.banners FOR SELECT
    USING (is_active = true OR public.current_admin_role() IN ('super_admin', 'marketing_admin', 'viscom_admin'));

CREATE POLICY "Public can read blocked service dates"
    ON public.blocked_dates FOR SELECT
    USING (true);

-- =========================================================================
-- ADMIN WRITE POLICIES (Role-Scoped)
-- =========================================================================

-- Categories: super_admin, cdft_admin, marketing_admin
CREATE POLICY "Authorized admins manage categories"
    ON public.categories FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'));

-- Products: super_admin, cdft_admin, marketing_admin
CREATE POLICY "Authorized admins manage products"
    ON public.products FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'marketing_admin'));

-- Product Media: super_admin, viscom_admin
CREATE POLICY "VisCom and Super Admin manage product media"
    ON public.product_media FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'viscom_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'viscom_admin'));

-- Makers & Credits: super_admin, cdft_admin, viscom_admin
CREATE POLICY "Authorized admins manage makers"
    ON public.makers FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'viscom_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'viscom_admin'));

CREATE POLICY "Authorized admins manage product credits"
    ON public.product_credits FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'viscom_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'viscom_admin'));

-- Banners & Reviews & Coupons: super_admin, marketing_admin (+ viscom for banners)
CREATE POLICY "Marketing and Super Admin manage banners"
    ON public.banners FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'marketing_admin', 'viscom_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'marketing_admin', 'viscom_admin'));

CREATE POLICY "Marketing and Super Admin manage reviews"
    ON public.reviews FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'marketing_admin'));

CREATE POLICY "Marketing and Super Admin manage coupons"
    ON public.coupons FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'marketing_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'marketing_admin'));

-- Orders & Order Items: super_admin, cdft_admin, accounts_admin (read); Express controls granular field updates
CREATE POLICY "Authorized admins access orders"
    ON public.orders FOR SELECT
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'));

CREATE POLICY "Authorized admins update orders"
    ON public.orders FOR UPDATE
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'));

CREATE POLICY "Authorized admins read order items"
    ON public.order_items FOR SELECT
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'));

-- Customers: super_admin, cdft_admin, accounts_admin
CREATE POLICY "Authorized admins read customers"
    ON public.customers FOR SELECT
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin', 'accounts_admin'));

-- Custom Requests & Service Bookings & Blocked Dates: super_admin, cdft_admin
CREATE POLICY "CDFT and Super Admin manage custom requests"
    ON public.custom_requests FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

CREATE POLICY "CDFT and Super Admin manage service bookings"
    ON public.service_bookings FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

CREATE POLICY "CDFT and Super Admin manage blocked dates"
    ON public.blocked_dates FOR ALL
    USING (public.current_admin_role() IN ('super_admin', 'cdft_admin'))
    WITH CHECK (public.current_admin_role() IN ('super_admin', 'cdft_admin'));

-- Admin Users: Admins can read their own row; ONLY super_admin can list/create/modify admin_users.
-- Public users or non-super-admins can NEVER self-assign roles.
CREATE POLICY "Admins can read own admin profile"
    ON public.admin_users FOR SELECT
    USING (id = auth.uid() OR public.current_admin_role() = 'super_admin');

CREATE POLICY "Only Super Admin can insert admin users"
    ON public.admin_users FOR INSERT
    WITH CHECK (public.current_admin_role() = 'super_admin');

CREATE POLICY "Only Super Admin can update admin users"
    ON public.admin_users FOR UPDATE
    USING (public.current_admin_role() = 'super_admin')
    WITH CHECK (public.current_admin_role() = 'super_admin');

CREATE POLICY "Only Super Admin can delete admin users"
    ON public.admin_users FOR DELETE
    USING (public.current_admin_role() = 'super_admin');

-- Audit Logs: Super Admin and Accounts can read; writes occur via backend service_role
CREATE POLICY "Super Admin and Accounts can read audit logs"
    ON public.audit_logs FOR SELECT
    USING (public.current_admin_role() IN ('super_admin', 'accounts_admin'));

-- order_counters: No client policies (accessed solely via SECURITY DEFINER function / service_role)
