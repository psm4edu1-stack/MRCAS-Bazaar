-- MRCAS Bazaar - Supabase Storage Buckets & Policies
-- Migration 003: Public media buckets & Private custom-reference bucket

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    (
        'product-media',
        'product-media',
        true,
        10485760, -- 10 MB (images + short clips)
        ARRAY['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm']
    ),
    (
        'site-assets',
        'site-assets',
        true,
        5242880, -- 5 MB
        ARRAY['image/webp', 'image/jpeg', 'image/png']
    ),
    (
        'custom-references',
        'custom-references',
        false, -- PRIVATE bucket: accessed only via signed URLs for CDFT / Super Admin
        5242880, -- 5 MB per file (Wireframe Board 04)
        ARRAY['image/jpeg', 'image/png', 'image/webp']
    )
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage Object Policies
CREATE POLICY "Public read access for product-media"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'product-media');

CREATE POLICY "Public read access for site-assets"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'site-assets');

CREATE POLICY "Authorized admins upload product-media"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'product-media'
        AND public.current_admin_role() IN ('super_admin', 'viscom_admin')
    );

CREATE POLICY "Authorized admins delete product-media"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'product-media'
        AND public.current_admin_role() IN ('super_admin', 'viscom_admin')
    );

CREATE POLICY "Authorized admins upload site-assets"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'site-assets'
        AND public.current_admin_role() IN ('super_admin', 'viscom_admin', 'marketing_admin', 'cdft_admin')
    );

CREATE POLICY "CDFT and Super Admin read private custom-references"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'custom-references'
        AND public.current_admin_role() IN ('super_admin', 'cdft_admin')
    );
