-- MRCAS Bazaar - Initial Category Seed Data
-- Covers all 4 top-level categories and subcategories from the Proposal & Wireframe

-- 1. Top-level Categories
INSERT INTO public.categories (name, slug, parent_id, description, seo_title, meta_description, sort_order, is_active)
VALUES
    (
        'Home Décor',
        'home-decor',
        NULL,
        'Handmade wall art, paintings, jute pieces, chenille flowers, and crochet décor crafted by MRCAS CDFT students.',
        'Handmade Home Décor | MRCAS Bazaar',
        'Shop handcrafted wall hangers, paintings, string art, jute décor, and crochet pieces made by MRCAS Madurai students.',
        1,
        true
    ),
    (
        'Accessories',
        'accessories',
        NULL,
        'Handcrafted hair clips, bows, scrunchies, silk thread & kundan bangles, bracelets, and saree brooches.',
        'Handmade Accessories & Jewellery | MRCAS Bazaar',
        'Explore handmade kundan bangles, chenille hair clips, scrunchies, bead bracelets, and saree brooches by MRCAS students.',
        2,
        true
    ),
    (
        'Others',
        'others',
        NULL,
        'Custom embroidery, hand-painted sarees, mobile charms, T-shirt printing, and handmade key chains.',
        'Custom Apparel, Sarees & Gifts | MRCAS Bazaar',
        'Discover hand-painted sarees, custom embroidered T-shirts, mobile charms, and handmade key chains from MRCAS Bazaar.',
        3,
        true
    ),
    (
        'Services',
        'services',
        NULL,
        'Book student-led Mehandi, nail art, hair-do, and saree pre-pleating services on campus or at your Madurai venue.',
        'Book Mehandi, Hair-do & Styling Services | MRCAS Bazaar',
        'Book affordable Mehandi, nail art, hair-do, and saree pre-pleating services by MRCAS CDFT students in Madurai.',
        4,
        true
    )
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    seo_title = EXCLUDED.seo_title,
    meta_description = EXCLUDED.meta_description,
    sort_order = EXCLUDED.sort_order,
    is_active = EXCLUDED.is_active;

-- 2. Home Décor Subcategories
INSERT INTO public.categories (name, slug, parent_id, description, sort_order, is_active)
SELECT sub.name, sub.slug, p.id, sub.description, sub.sort_order, true
FROM public.categories p
CROSS JOIN (
    VALUES
        ('Chenille Flowers', 'chenille-flowers', 'Hand-twisted fuzzy chenille flower bouquets and stems.', 1),
        ('Wall Hangers', 'wall-hangers', 'Decorative handcrafted wall hangers for home and hostel rooms.', 2),
        ('Paintings', 'paintings', 'Glass, canvas, embossed, and mandala art paintings.', 3),
        ('String Art', 'string-art', 'Customised thread and nail string art name boards and motifs.', 4),
        ('Jute Products', 'jute-products', 'Eco-friendly jute wall hangers, clocks, table runners, and place mats.', 5),
        ('Hand-painted Wall Décor', 'hand-painted-wall-decor', 'Hand-painted wooden and fabric wall art pieces.', 6),
        ('Crochet Bags & Pouches', 'crochet-bags-pouches', 'Handmade crochet tote bags, slings, and utility pouches.', 7)
) AS sub(name, slug, description, sort_order)
WHERE p.slug = 'home-decor'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    parent_id = EXCLUDED.parent_id,
    description = EXCLUDED.description,
    sort_order = EXCLUDED.sort_order;

-- 3. Accessories Subcategories
INSERT INTO public.categories (name, slug, parent_id, description, sort_order, is_active)
SELECT sub.name, sub.slug, p.id, sub.description, sub.sort_order, true
FROM public.categories p
CROSS JOIN (
    VALUES
        ('Hair Clips, Bows & Scrunchies', 'hair-clips-bows-scrunchies', 'Fabric bows, scrunchies, chenille headbands, and kundan hair clips.', 1),
        ('Bangles', 'bangles', 'Handmade silk thread and kundan bangle sets for festivals and weddings.', 2),
        ('Bracelets & Neck Chains', 'bracelets-neck-chains', 'Customised bead and charm bracelets and invisible neck chains.', 3),
        ('Saree Brooches', 'saree-brooches', 'Handcrafted embellished saree pins and brooches.', 4)
) AS sub(name, slug, description, sort_order)
WHERE p.slug = 'accessories'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    parent_id = EXCLUDED.parent_id,
    description = EXCLUDED.description,
    sort_order = EXCLUDED.sort_order;

-- 4. Others Subcategories
INSERT INTO public.categories (name, slug, parent_id, description, sort_order, is_active)
SELECT sub.name, sub.slug, p.id, sub.description, sub.sort_order, true
FROM public.categories p
CROSS JOIN (
    VALUES
        ('Mobile Charms', 'mobile-charms', 'Beaded and clay phone charms and straps.', 1),
        ('Customised Embroidery', 'customised-embroidery', 'Hand embroidery on kerchiefs, T-shirts, and blouse brooch work.', 2),
        ('Sarees', 'sarees', 'Hand-painted and hand-embroidered designer sarees.', 3),
        ('T-Shirts & Printing', 't-shirts', 'Custom printed and embroidered college and casual T-shirts.', 4),
        ('Key Chains', 'key-chains', 'Handmade chenille, polymer clay, and crochet key chains.', 5)
) AS sub(name, slug, description, sort_order)
WHERE p.slug = 'others'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    parent_id = EXCLUDED.parent_id,
    description = EXCLUDED.description,
    sort_order = EXCLUDED.sort_order;

-- 5. Services Subcategories
INSERT INTO public.categories (name, slug, parent_id, description, sort_order, is_active)
SELECT sub.name, sub.slug, p.id, sub.description, sub.sort_order, true
FROM public.categories p
CROSS JOIN (
    VALUES
        ('Mehandi', 'mehandi', 'Bridal, festive, and minimal organic henna art.', 1),
        ('Nail Art', 'nail-art', 'Custom nail extensions, gel art, and festive nail styling.', 2),
        ('Hair-do', 'hair-do', 'Traditional bridal, floral, and party hair styling.', 3),
        ('Saree Pre-pleating', 'saree-pre-pleating', 'Crisp box-folded saree pre-pleating and ironing service.', 4)
) AS sub(name, slug, description, sort_order)
WHERE p.slug = 'services'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    parent_id = EXCLUDED.parent_id,
    description = EXCLUDED.description,
    sort_order = EXCLUDED.sort_order;
