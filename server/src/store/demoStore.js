import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.NODE_ENV === 'test'
  ? fs.mkdtempSync(path.join(os.tmpdir(),'mrcas-tests-'))
  : path.resolve(__dirname, '../../data');
export { DATA_DIR };
const STORE_FILE = path.join(DATA_DIR, 'demo-store.json');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

export function createInitialDemoState() {
  return {
    mode: 'demo_store',
    settings: {
      storeName: 'MRCAS Bazaar',
      collegeName: 'Manikam Ramaswami College of Arts & Science, Madurai',
      whatsappNumber: '919000000000',
      upiId: 'mrcasbazaar@upi',
      deliveryFee: null,
      campusPickupLabel: 'MRCAS Campus Pick-up Desk (CDFT Block)',
    },
    adminUsers: [
      {
        id: 'adm-super-1',
        fullName: 'Karthikeyan T.',
        email: 'superadmin@mrcas.edu.in',
        passwordHash: hashPassword('Mrcas@2026'),
        department: 'Computer Science',
        role: 'super_admin',
        isActive: true,
        isDemo: true,
      },
      {
        id: 'adm-cdft-1',
        fullName: 'Prof. Kavitha S.',
        email: 'cdft@mrcas.edu.in',
        passwordHash: hashPassword('Cdft@2026'),
        department: 'Costume Designing & Fashion Technology',
        role: 'cdft_admin',
        isActive: true,
        isDemo: true,
      },
      {
        id: 'adm-viscom-1',
        fullName: 'Aravindhan V.',
        email: 'viscom@mrcas.edu.in',
        passwordHash: hashPassword('Viscom@2026'),
        department: 'Visual Communication',
        role: 'viscom_admin',
        isActive: true,
        isDemo: true,
      },
      {
        id: 'adm-marketing-1',
        fullName: 'Swathi Lakshmi N.',
        email: 'marketing@mrcas.edu.in',
        passwordHash: hashPassword('Marketing@2026'),
        department: 'BBA Digital Marketing',
        role: 'marketing_admin',
        isActive: true,
        isDemo: true,
      },
      {
        id: 'adm-accounts-1',
        fullName: 'Meenakshi R.',
        email: 'accounts@mrcas.edu.in',
        passwordHash: hashPassword('Accounts@2026'),
        department: 'Accounts',
        role: 'accounts_admin',
        isActive: true,
        isDemo: true,
      },
    ],
    categories: [
      {
        id: 'cat-1',
        name: 'Home Décor',
        slug: 'home-decor',
        tagline: 'Wall art, jute, chenille & crochet',
        description: 'Handcrafted wall art, chenille bouquets, jute table accents, and crochet pouches.',
        image: '/images/jute-runner.svg',
        subcategories: [
          'Chenille Flowers',
          'Wall Hangers',
          'Paintings',
          'String Art',
          'Jute Products',
          'Crochet Bags & Pouches',
        ],
        isActive: true,
        sortOrder: 1,
      },
      {
        id: 'cat-2',
        name: 'Accessories',
        slug: 'accessories',
        tagline: 'Hair clips, bangles, bracelets',
        description: 'Silk-thread & kundan bangles, bows, scrunchies, charm bracelets, and saree brooches.',
        image: '/images/kundan-bangles.svg',
        subcategories: ['Bangles', 'Hair Clips & Scrunchies', 'Bracelets', 'Saree Brooches'],
        isActive: true,
        sortOrder: 2,
      },
      {
        id: 'cat-3',
        name: 'Others',
        slug: 'others',
        tagline: 'Sarees, T-shirts, charms & key chains',
        description: 'Hand-painted sarees, custom embroidery, mobile charms, and handmade key chains.',
        image: '/images/handpainted-saree.svg',
        subcategories: ['Sarees', 'Custom Embroidery', 'Mobile Charms', 'T-Shirts', 'Key Chains'],
        isActive: true,
        sortOrder: 3,
      },
      {
        id: 'cat-4',
        name: 'Services',
        slug: 'services',
        tagline: 'Mehandi, nail art, hair-do, saree pre-pleating',
        description: 'Book student-led styling services on MRCAS campus or at your venue in Madurai.',
        image: '/images/services-mehandi.svg',
        subcategories: ['Mehandi', 'Nail Art', 'Hair-do', 'Saree Pre-pleating'],
        isActive: true,
        sortOrder: 4,
      },
    ],
    makers: [
      {
        id: 'maker-1',
        name: 'Priyadharshini S.',
        department: 'CDFT',
        year: 'III B.Sc. CDFT',
        bio: 'Specialises in silk-thread and kundan bridal bangles, saree brooches, and hand-painted festive sarees.',
        specialty: 'Bangles & Sarees',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-navy-800',
      },
      {
        id: 'maker-2',
        name: 'Keerthana M.',
        department: 'CDFT',
        year: 'II B.Sc. CDFT',
        bio: 'Creates pastel chenille bouquets, crochet pouches, and cute handmade keychains for gifting.',
        specialty: 'Chenille & Crochet',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-emerald-700',
      },
      {
        id: 'maker-3',
        name: 'Harini R.',
        department: 'CDFT',
        year: 'III B.Sc. CDFT',
        bio: 'Leads bridal & festive Mehandi, traditional hair-do styling, and box-folded saree pre-pleating.',
        specialty: 'Mehandi & Hair-do',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-amber-700',
      },
      {
        id: 'maker-4',
        name: 'Divya Bharathi K.',
        department: 'CDFT',
        year: 'II B.Sc. CDFT',
        bio: 'Crafts natural jute table runners, string art boards, and embossed mandala wall canvases.',
        specialty: 'Home Décor & Jute',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-indigo-700',
      },
      {
        id: 'maker-5',
        name: 'Aravindhan V.',
        department: 'VisCom',
        year: 'III B.Sc. Visual Communication',
        bio: 'Lead product photographer and behind-the-scenes reel director for MRCAS Bazaar.',
        specialty: 'Product Photography',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-slate-700',
      },
      {
        id: 'maker-6',
        name: 'Nandhini P.',
        department: 'VisCom',
        year: 'II B.Sc. Visual Communication',
        bio: 'Handles flat-lay styling, natural-light craft shoots, and image curation.',
        specialty: 'Visual Styling',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-rose-700',
      },
      {
        id: 'maker-7',
        name: 'Karthikeyan T.',
        department: 'CS',
        year: 'III B.Sc. Computer Science',
        bio: 'Full-stack student developer managing frontend UI, backend APIs, and admin tools.',
        specialty: 'Web Engineering',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-navy-900',
      },
      {
        id: 'maker-8',
        name: 'Swathi Lakshmi N.',
        department: 'BBA DM',
        year: 'III BBA Digital Marketing',
        bio: 'Manages Instagram campaigns, product SEO copywriting, and customer WhatsApp support.',
        specialty: 'Digital Marketing & SEO',
        photoUrl: '',
        consentGiven: true,
        status: 'active',
        avatarBg: 'bg-teal-700',
      },
    ],
    products: [
      {
        id: 'prod-1',
        name: 'Kundan & Silk Thread Bangles Set',
        slug: 'kundan-silk-thread-bangles',
        category: 'Accessories',
        categorySlug: 'accessories',
        subcategory: 'Bangles',
        price: 349,
        type: 'ready',
        customisable: true,
        bestseller: true,
        stockQty: 14,
        leadTimeDays: 3,
        sizes: ['2.4', '2.6', '2.8'],
        colours: ['Maroon', 'Forest Green', 'Antique Gold'],
        makerId: 'maker-1',
        makerName: 'Priyadharshini S.',
        makerDept: 'CDFT',
        photographerName: 'Aravindhan V.',
        image: '/images/kundan-bangles.svg',
        images: [
          { url: '/images/kundan-bangles.svg', alt: 'Maroon, green and gold kundan silk thread bangles' },
        ],
        videoUrl: '',
        shortDescription:
          'Hand-wrapped silk thread bangles embellished with sparkling kundan stones and gold bead work.',
        longDescription:
          'Each bangle set is hand-wrapped in high-sheen silk thread and adorned with precision-placed kundan stones by III B.Sc. CDFT students. Ideal for Pongal, college cultural fests, weddings, and family functions.',
        careInstructions: 'Keep away from water and perfume. Store in the provided fabric pouch.',
        seoTitle: 'Handmade Kundan & Silk Thread Bangles | MRCAS Bazaar',
        metaDescription: 'Custom saree-matched kundan bangles handcrafted by MRCAS CDFT students.',
        rating: 4.9,
        reviewCount: 24,
        status: 'active',
      },
      {
        id: 'prod-2',
        name: 'Pastel Chenille Flower Bouquet',
        slug: 'pastel-chenille-flower-bouquet',
        category: 'Home Décor',
        categorySlug: 'home-decor',
        subcategory: 'Chenille Flowers',
        price: 299,
        type: 'ready',
        customisable: true,
        bestseller: true,
        stockQty: 9,
        leadTimeDays: 2,
        sizes: ['5 Stems', '9 Stems'],
        colours: ['Blush & Lavender', 'Sunflower Yellow', 'Peach Cream'],
        makerId: 'maker-2',
        makerName: 'Keerthana M.',
        makerDept: 'CDFT',
        photographerName: 'Nandhini P.',
        image: '/images/chenille-flowers.svg',
        images: [
          { url: '/images/chenille-flowers.svg', alt: 'Pastel handmade chenille pipe-cleaner flower bouquet' },
        ],
        videoUrl: '',
        shortDescription:
          'Everlasting fuzzy chenille pipe-cleaner blooms wrapped in boutique kraft paper with a satin ribbon.',
        longDescription:
          'Hand-twisted petal by petal using plush chenille stems that never wilt. A thoughtful, eco-friendly gift for birthdays, farewells, desk décor, and college events.',
        careInstructions: 'Dust gently with a dry soft brush; avoid moisture.',
        seoTitle: 'Pastel Chenille Flower Bouquet | MRCAS Bazaar',
        metaDescription: 'Handmade everlasting chenille flowers crafted by MRCAS students.',
        rating: 4.8,
        reviewCount: 19,
        status: 'active',
      },
      {
        id: 'prod-3',
        name: 'Braided Jute Table Runner & Wall Set',
        slug: 'braided-jute-table-runner',
        category: 'Home Décor',
        categorySlug: 'home-decor',
        subcategory: 'Jute Products',
        price: 499,
        type: 'ready',
        customisable: false,
        bestseller: true,
        stockQty: 6,
        leadTimeDays: 4,
        sizes: ['4-Seater (120 cm)', '6-Seater (160 cm)'],
        colours: ['Natural Jute', 'Jute & Ivory Trim'],
        makerId: 'maker-4',
        makerName: 'Divya Bharathi K.',
        makerDept: 'CDFT',
        photographerName: 'Aravindhan V.',
        image: '/images/jute-runner.svg',
        images: [
          { url: '/images/jute-runner.svg', alt: 'Braided natural jute table runner and macrame wall hanger' },
        ],
        videoUrl: '',
        shortDescription:
          'Eco-friendly hand-braided natural jute table runner paired with matching macramé tassel accents.',
        longDescription:
          'Crafted from 100% biodegradable natural jute fibre, braided and stitched for durability. Brings warm earthy texture to dining tables, study desks, and hostel rooms.',
        careInstructions: 'Spot clean with a mild damp cloth and dry flat in shade.',
        seoTitle: 'Braided Jute Table Runner | MRCAS Bazaar',
        metaDescription: 'Eco-friendly handmade jute home decor from MRCAS Madurai.',
        rating: 4.9,
        reviewCount: 14,
        status: 'active',
      },
      {
        id: 'prod-4',
        name: 'Royal Navy & Gold Mandala Canvas',
        slug: 'navy-gold-mandala-canvas',
        category: 'Home Décor',
        categorySlug: 'home-decor',
        subcategory: 'Paintings',
        price: 650,
        type: 'custom',
        customisable: true,
        bestseller: true,
        stockQty: 3,
        leadTimeDays: 5,
        sizes: ['10×10 inch', '12×12 inch'],
        colours: ['Navy & Gold', 'Emerald & Gold'],
        makerId: 'maker-4',
        makerName: 'Divya Bharathi K.',
        makerDept: 'CDFT',
        photographerName: 'Nandhini P.',
        image: '/images/mandala-art.svg',
        images: [
          { url: '/images/mandala-art.svg', alt: 'Navy blue and gold hand-dotted mandala canvas artwork' },
        ],
        videoUrl: '',
        shortDescription:
          'Hand-dotted intricate mandala artwork on stretched cotton canvas with metallic gold highlights.',
        longDescription:
          'Hand-painted over 12+ hours using fine acrylic dot-art and metallic gold ink, sealed with a matte UV protective coat.',
        careInstructions: 'Wipe lightly with a dry microfiber cloth.',
        seoTitle: 'Navy & Gold Mandala Wall Canvas | MRCAS Bazaar',
        metaDescription: 'Hand-painted mandala wall decor crafted by MRCAS students.',
        rating: 5.0,
        reviewCount: 11,
        status: 'active',
      },
      {
        id: 'prod-5',
        name: 'Crochet Utility Pouch & Keychain',
        slug: 'crochet-utility-pouch-keychain',
        category: 'Home Décor',
        categorySlug: 'home-decor',
        subcategory: 'Crochet Bags & Pouches',
        price: 380,
        type: 'ready',
        customisable: true,
        bestseller: false,
        stockQty: 11,
        leadTimeDays: 3,
        sizes: ['Standard Pouch'],
        colours: ['Navy & Cream', 'Sage & Ivory'],
        makerId: 'maker-2',
        makerName: 'Keerthana M.',
        makerDept: 'CDFT',
        photographerName: 'Nandhini P.',
        image: '/images/crochet-pouch.svg',
        images: [
          { url: '/images/crochet-pouch.svg', alt: 'Navy crochet pouch with white daisy keychain charm' },
        ],
        videoUrl: '',
        shortDescription:
          'Thick cotton-yarn handmade crochet zippered pouch paired with a matching daisy bag charm.',
        longDescription:
          'Tight-stitch handmade crochet pouch lined with soft cotton fabric to hold stationery, cosmetics, or earbuds safely.',
        careInstructions: 'Hand wash gently in cold water and air dry flat.',
        seoTitle: 'Handmade Crochet Pouch & Keychain | MRCAS Bazaar',
        metaDescription: 'Cotton-yarn handmade crochet zippered pouch by MRCAS students.',
        rating: 4.7,
        reviewCount: 16,
        status: 'active',
      },
      {
        id: 'prod-6',
        name: 'Hand-Painted Floral Cotton-Silk Saree',
        slug: 'hand-painted-floral-saree',
        category: 'Others',
        categorySlug: 'others',
        subcategory: 'Sarees',
        price: 1850,
        type: 'custom',
        customisable: true,
        bestseller: true,
        stockQty: 2,
        leadTimeDays: 7,
        sizes: ['5.5m + Unstitched Blouse'],
        colours: ['Ivory & Maroon', 'Pastel Peach'],
        makerId: 'maker-1',
        makerName: 'Priyadharshini S.',
        makerDept: 'CDFT',
        photographerName: 'Aravindhan V.',
        image: '/images/handpainted-saree.svg',
        images: [
          { url: '/images/handpainted-saree.svg', alt: 'Ivory cotton-silk saree with hand-painted floral border' },
        ],
        videoUrl: '',
        shortDescription:
          'Lightweight ivory cotton-silk saree featuring hand-painted botanical motifs and delicate thread highlights.',
        longDescription:
          'Each saree is individually hand-painted using wash-fast fabric pigments and heat-set by MRCAS CDFT senior students.',
        careInstructions: 'First wash dry clean recommended; later gentle cold hand wash.',
        seoTitle: 'Hand-Painted Floral Cotton-Silk Saree | MRCAS Bazaar',
        metaDescription: 'Custom hand-painted cotton-silk saree by MRCAS CDFT students.',
        rating: 5.0,
        reviewCount: 9,
        status: 'active',
      },
      {
        id: 'prod-7',
        name: 'Satin Bow, Scrunchie & Hair Clip Pack',
        slug: 'satin-bow-scrunchie-clip-pack',
        category: 'Accessories',
        categorySlug: 'accessories',
        subcategory: 'Hair Clips & Scrunchies',
        price: 199,
        type: 'ready',
        customisable: false,
        bestseller: false,
        stockQty: 22,
        leadTimeDays: 1,
        sizes: ['3-Piece Combo'],
        colours: ['Midnight Navy', 'Pearl Blush', 'Wine Red'],
        makerId: 'maker-2',
        makerName: 'Keerthana M.',
        makerDept: 'CDFT',
        photographerName: 'Nandhini P.',
        image: '/images/accessories-clips.svg',
        images: [
          { url: '/images/accessories-clips.svg', alt: 'Satin scrunchie, bow clip and pearl hair pin combo' },
        ],
        videoUrl: '',
        shortDescription:
          'Anti-breakage satin scrunchie, structured ribbon bow clip, and pearl-trimmed hair pin combo.',
        longDescription:
          'Stitched from smooth bridal satin that glides gently on hair without pulling. A campus everyday favourite.',
        careInstructions: 'Spot clean gently with mild soap.',
        seoTitle: 'Satin Bow & Scrunchie Hair Accessory Pack | MRCAS Bazaar',
        metaDescription: 'Handmade satin hair clips, bows and scrunchies from MRCAS.',
        rating: 4.8,
        reviewCount: 31,
        status: 'active',
      },
      {
        id: 'prod-8',
        name: 'Custom Embroidered Kerchief & Keychain Set',
        slug: 'custom-embroidered-kerchief-keychain',
        category: 'Others',
        categorySlug: 'others',
        subcategory: 'Custom Embroidery',
        price: 249,
        type: 'custom',
        customisable: true,
        bestseller: false,
        stockQty: 15,
        leadTimeDays: 3,
        sizes: ['Standard'],
        colours: ['White & Navy Thread', 'Cream & Gold Thread'],
        makerId: 'maker-1',
        makerName: 'Priyadharshini S.',
        makerDept: 'CDFT',
        photographerName: 'Aravindhan V.',
        image: '/images/embroidery-gift.svg',
        images: [
          { url: '/images/embroidery-gift.svg', alt: 'Hand-embroidered cotton kerchief in wooden hoop' },
        ],
        videoUrl: '',
        shortDescription:
          'Pure cotton handkerchief with hand-embroidered initials/floral vine plus a handmade clay-chenille keychain.',
        longDescription:
          'Personalise with any initials, name, or subtle floral motif. Hand-stitched using colourfast anchor threads.',
        careInstructions: 'Gentle hand wash; iron on reverse.',
        seoTitle: 'Custom Hand-Embroidered Kerchief Gift Set | MRCAS Bazaar',
        metaDescription: 'Personalised hand embroidery gifts crafted by MRCAS students.',
        rating: 4.9,
        reviewCount: 12,
        status: 'active',
      },
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Mehandi',
        slug: 'mehandi',
        image: '/images/services-mehandi.svg',
        description:
          'Bridal, festive, and minimal organic henna art applied by trained CDFT students.',
        startingPrice: null,
        pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
        isActive: true,
      },
      {
        id: 'srv-2',
        name: 'Nail Art',
        slug: 'nail-art',
        image: '/images/services-nailart.svg',
        description:
          'Custom French tips, shimmer ombre, floral brush nail art, and reusable press-on sets.',
        startingPrice: null,
        pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
        isActive: true,
      },
      {
        id: 'srv-3',
        name: 'Hair-do',
        slug: 'hair-do',
        image: '/images/services-hairdo.svg',
        description:
          'Traditional bridal jadai, jasmine floral buns, and party curls for college & family events.',
        startingPrice: null,
        pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
        isActive: true,
      },
      {
        id: 'srv-4',
        name: 'Saree Pre-pleating',
        slug: 'saree-pre-pleating',
        image: '/images/handpainted-saree.svg',
        description:
          'Precision steam-ironed and box-folded shoulder & waist pleats ready for 3-minute draping.',
        startingPrice: null,
        pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
        isActive: true,
      },
    ],
    offers: [
      {
        id: 'offer-1',
        badge: 'Pongal Special',
        title: 'Flat 15% Off on Kundan & Silk Thread Bangles',
        subtitle: 'Custom saree-matched shades crafted by CDFT seniors.',
        discountType: 'percent',
        discountValue: 15,
        startDate: '2026-12-01',
        endDate: '2027-01-31',
        isActive: true,
        cta: 'Shop Accessories',
        to: '/shop/accessories',
        image: '/images/kundan-bangles.svg',
        accent: 'from-navy-900 to-navy-800',
      },
      {
        id: 'offer-2',
        badge: 'Campus Exclusive',
        title: 'Free MRCAS Campus Pick-up on Every Order',
        subtitle: 'Order online and collect directly from CDFT Studio Desk.',
        discountType: 'fixed',
        discountValue: 0,
        startDate: '2026-12-01',
        endDate: '2027-04-30',
        isActive: true,
        cta: 'Explore All Crafts',
        to: '/shop',
        image: '/images/chenille-flowers.svg',
        accent: 'from-navy-800 to-indigo-900',
      },
      {
        id: 'offer-3',
        badge: 'Event Combo',
        title: 'Mehandi + Saree Pre-Pleating Event Slot',
        subtitle: 'Book student stylists together for fests & family functions.',
        discountType: 'percent',
        discountValue: 10,
        startDate: '2026-12-01',
        endDate: '2027-03-31',
        isActive: true,
        cta: 'Book Service Slot',
        to: '/services',
        image: '/images/services-mehandi.svg',
        accent: 'from-slate-900 to-navy-900',
      },
      {
        id: 'offer-4',
        badge: 'Home Décor Deal',
        title: 'Jute Runner & Mandala Wall Art Gift Sets',
        subtitle: 'Eco-friendly handmade pieces ready for gifting in Madurai.',
        discountType: 'percent',
        discountValue: 10,
        startDate: '2026-12-01',
        endDate: '2027-02-28',
        isActive: true,
        cta: 'Shop Home Décor',
        to: '/shop/home-decor',
        image: '/images/mandala-art.svg',
        accent: 'from-navy-950 to-navy-800',
      },
      {
        id: 'offer-5',
        badge: 'Made For You',
        title: 'Custom Hand-Painted Sarees & Embroidery',
        subtitle: 'Share your motif idea & receive a sketch within 2 days.',
        discountType: 'fixed',
        discountValue: 0,
        startDate: '2026-12-01',
        endDate: '2027-06-30',
        isActive: true,
        cta: 'Request Custom Piece',
        to: '/custom-order',
        image: '/images/handpainted-saree.svg',
        accent: 'from-navy-900 to-slate-800',
      },
    ],
    banners: [
      {
        id: 'ban-1',
        title: 'Free Campus Pick-up',
        subtitle: 'Collect orders free at MRCAS CDFT Studio Desk (Mon–Sat).',
        imageUrl: '/images/hero-craft.svg',
        altText: 'MRCAS Bazaar handmade crafts table display',
        placement: 'announcement',
        isActive: true,
      },
      {
        id: 'ban-2',
        title: 'Pongal Handmade Collection',
        subtitle: 'Explore hand-painted sarees, silk-thread bangles, and festive décor.',
        imageUrl: '/images/handpainted-saree.svg',
        altText: 'Hand-painted Pongal festive saree collection',
        placement: 'promo',
        isActive: true,
      },
    ],
    coupons: [
      {
        id: 'cpn-1',
        code: 'PONGAL15',
        discountType: 'percent',
        value: 15,
        minOrderAmount: 500,
        usedCount: 4,
        maxUses: 100,
        isActive: true,
      },
      {
        id: 'cpn-2',
        code: 'MRCAS50',
        discountType: 'fixed',
        value: 50,
        minOrderAmount: 300,
        usedCount: 9,
        maxUses: 200,
        isActive: true,
      },
    ],
    orders: [
      {
        id: 'ord-demo-1',
        orderNumber: 'MB-2612-0001',
        customerName: 'Ananya Krishnan',
        phone: '9876543210',
        email: 'ananya.k@example.com',
        pickupOnCampus: true,
        address: 'MRCAS Campus Pick-up Desk (CDFT Block)',
        pincode: '625005',
        items: [
          {
            productId: 'prod-1',
            name: 'Kundan & Silk Thread Bangles Set',
            qty: 2,
            unitPrice: 349,
            selectedSize: '2.6',
            selectedColour: 'Maroon',
          },
        ],
        subtotal: 698,
        discountAmount: 0,
        shippingFee: 0,
        total: 698,
        couponCode: '',
        paymentMethod: 'Demo UPI Confirmation',
        paymentStatus: 'Paid (Demo)',
        orderStatus: 'Delivered',
        createdAt: '2026-12-06T10:30:00.000Z',
      },
      {
        id: 'ord-demo-2',
        orderNumber: 'MB-2612-0002',
        customerName: 'Meenakshi Sundaram',
        phone: '9842112233',
        email: 'meenakshi@example.com',
        pickupOnCampus: false,
        address: '42 West Masi Street, Madurai',
        pincode: '625001',
        items: [
          {
            productId: 'prod-3',
            name: 'Braided Jute Table Runner & Wall Set',
            qty: 1,
            unitPrice: 499,
            selectedSize: '4-Seater (120 cm)',
            selectedColour: 'Natural Jute',
          },
          {
            productId: 'prod-2',
            name: 'Pastel Chenille Flower Bouquet',
            qty: 1,
            unitPrice: 299,
            selectedSize: '5 Stems',
            selectedColour: 'Blush & Lavender',
          },
        ],
        subtotal: 798,
        discountAmount: 0,
        shippingFee: 60,
        total: 858,
        couponCode: '',
        paymentMethod: 'Demo UPI Confirmation',
        paymentStatus: 'Paid (Demo)',
        orderStatus: 'Ready for pick-up',
        createdAt: '2026-12-07T14:15:00.000Z',
      },
      {
        id: 'ord-demo-3',
        orderNumber: 'MB-2612-0003',
        customerName: 'Kavitha Rajan',
        phone: '9789001122',
        email: 'kavitha.r@example.com',
        pickupOnCampus: true,
        address: 'MRCAS Campus Pick-up Desk (CDFT Block)',
        pincode: '625005',
        items: [
          {
            productId: 'prod-6',
            name: 'Hand-Painted Floral Cotton-Silk Saree',
            qty: 1,
            unitPrice: 1850,
            selectedSize: '5.5m + Unstitched Blouse',
            selectedColour: 'Ivory & Maroon',
          },
        ],
        subtotal: 1850,
        discountAmount: 0,
        shippingFee: 0,
        total: 1850,
        couponCode: '',
        paymentMethod: 'Demo UPI Confirmation',
        paymentStatus: 'Pending Verification (Demo)',
        orderStatus: 'New',
        createdAt: '2026-12-08T09:40:00.000Z',
      },
    ],
    customRequests: [
      {
        id: 'cust-demo-1',
        requestNumber: 'CR-2612-01',
        categoryLabel: 'Others — Hand-painted Saree / Custom Embroidery / T-Shirt / Keychain',
        details: 'Peacock motif in royal blue and gold on ivory silk-cotton saree for Pongal day.',
        referenceFileName: 'peacock-sketch-ref.jpg',
        quantity: 1,
        neededBy: '2027-01-10',
        customerName: 'Sivakami Devi',
        whatsappNumber: '9843055667',
        whatsappConsent: true,
        quotedPrice: 2100,
        advancePaid: 500,
        status: 'Quoted',
        createdAt: '2026-12-07T11:00:00.000Z',
      },
      {
        id: 'cust-demo-2',
        requestNumber: 'CR-2612-02',
        categoryLabel: 'Home Décor — Custom Wall Art / String Art / Jute / Crochet',
        details: 'Heart & couple initials "A & K" in navy and gold threads, 12x12 wood base.',
        referenceFileName: '',
        quantity: 1,
        neededBy: '2026-12-22',
        customerName: 'Deepika N.',
        whatsappNumber: '9600233445',
        whatsappConsent: true,
        quotedPrice: null,
        advancePaid: 0,
        status: 'New',
        createdAt: '2026-12-08T08:20:00.000Z',
      },
    ],
    serviceBookings: [
      {
        id: 'book-demo-1',
        bookingNumber: 'SB-2612-01',
        serviceName: 'Mehandi',
        eventDate: '2026-12-19',
        timeSlot: 'Morning (9 AM – 12 PM)',
        peopleCount: 3,
        venueType: 'MRCAS campus',
        venueAddress: 'MRCAS Main Auditorium Green Room',
        customerName: 'Pavithra M.',
        whatsappNumber: '9865412345',
        notes: 'Arabic floral mehandi for 3 friends ahead of college cultural day.',
        status: 'Confirmed',
        createdAt: '2026-12-06T16:10:00.000Z',
      },
      {
        id: 'book-demo-2',
        bookingNumber: 'SB-2612-02',
        serviceName: 'Saree Pre-pleating',
        eventDate: '2026-12-21',
        timeSlot: 'Afternoon (1 PM – 4 PM)',
        peopleCount: 2,
        venueType: 'External venue',
        venueAddress: 'Anna Nagar, Madurai — drop-off at CDFT block',
        customerName: 'Lakshmi Priya',
        whatsappNumber: '9791234567',
        notes: '2 Kanjeevaram silk sarees for family wedding, height 5ft 4in.',
        status: 'Pending',
        createdAt: '2026-12-08T10:05:00.000Z',
      },
    ],
    blockedDates: [
      { id: 'blk-1', date: '2026-12-25', reason: 'Christmas Holiday' },
      { id: 'blk-2', date: '2027-01-01', reason: 'New Year Holiday' },
    ],
    reviews: [
      {
        id: 'rev-1',
        productId: 'prod-1',
        reviewerName: 'Gayathri S., Madurai',
        rating: 5,
        text: 'The maroon kundan bangles matched my Pongal saree perfectly! Amazing craftsmanship by the CDFT students.',
        approved: true,
        createdAt: '2026-12-05T12:00:00.000Z',
      },
      {
        id: 'rev-2',
        productId: 'prod-2',
        reviewerName: 'Ramesh Babu, Alumni',
        rating: 5,
        text: 'Ordered the chenille flower bouquet for our department event. Fast campus pick-up and lovely wrapping.',
        approved: true,
        createdAt: '2026-12-06T14:20:00.000Z',
      },
      {
        id: 'rev-3',
        productId: 'prod-6',
        reviewerName: 'Sowmya V., III BBA',
        rating: 4,
        text: 'The hand-painted saree motifs look super neat in person!',
        approved: false,
        createdAt: '2026-12-08T11:00:00.000Z',
      },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        adminEmail: 'superadmin@mrcas.edu.in',
        adminRole: 'super_admin',
        action: 'DEMO_STORE_INITIALIZED',
        entityType: 'system',
        entityId: 'demo-store',
        summary: 'Initialized MRCAS Bazaar server-side presentation demo store.',
        createdAt: '2026-12-08T08:00:00.000Z',
      },
    ],
  };
}

let memoryStore = null;
let loadedBytes = null;
const backupDir = path.join(DATA_DIR, 'backups');
const lock = STORE_FILE + '.lock';
const collections = [
  'adminUsers', 'categories', 'makers', 'products', 'services', 'offers', 'banners',
  'coupons', 'orders', 'customRequests', 'serviceBookings', 'blockedDates', 'reviews', 'auditLogs',
];

// Backfill only the original named merchandise campaigns. A banner link or
// default image alone is not permission to discount a whole category.
function linkLegacyOffers(store) {
  const namedCampaigns = new Map([
    ['Flat 15% Off on Kundan & Silk Thread Bangles', ['Kundan & Silk Thread Bangles Set']],
    ['Jute Runner & Mandala Wall Art Gift Sets', [
      'Braided Jute Table Runner & Wall Set', 'Royal Navy & Gold Mandala Canvas',
    ]],
  ]);
  for (const campaign of store.offers) {
    if (campaign.productIds !== undefined) continue;
    const names = namedCampaigns.get(campaign.title) ?? [];
    campaign.productIds = store.products.filter(p =>
      names.includes(p.name) && campaign.to === '/shop/' + p.categorySlug
    ).map(p => p.id);
  }
  return store;
}

function storeError(operation, cause) {
  const reason = cause.code || (cause instanceof SyntaxError ? 'invalid JSON' : 'invalid data');
  return Object.assign(new Error(
    `Cannot ${operation} demo-store.json (${reason}). Check permissions, disk space and writer lock. ` +
    'Preserve the file and restore a verified copy from backups if needed.',
    { cause }
  ), { status: 503, code: 'DEMO_STORE_UNAVAILABLE' });
}

function parseStore(bytes) {
  const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (!raw.trim()) throw Object.assign(new Error('Empty catalogue'), { code: 'EMPTY_FILE' });
  const data = JSON.parse(raw);
  if (data?.mode !== 'demo_store' || !data.settings || typeof data.settings !== 'object' ||
      Array.isArray(data.settings) || collections.some(key => !Array.isArray(data[key])) ||
      data.products.some(p => !p?.id || typeof p.name !== 'string') ||
      data.offers.some(o => !o || typeof o !== 'object' || Array.isArray(o))) {
    throw Object.assign(new Error('Invalid catalogue structure'), { code: 'INVALID_STORE' });
  }
  return data;
}

function ensureLoaded() {
  if (memoryStore) return memoryStore;
  try {
    const bytes = fs.readFileSync(STORE_FILE);
    memoryStore = linkLegacyOffers(parseStore(bytes));
    loadedBytes = bytes;
    return memoryStore;
  } catch (cause) {
    throw storeError('load', cause);
  }
}

function cleanUp(file) {
  try {
    fs.unlinkSync(file);
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Demo store cleanup failed:', file, error.code);
  }
}

// Publish only fully written, flushed files. Never truncate the destination in place.
function atomicWrite(destination, bytes) {
  const temp = destination + '.' + crypto.randomUUID() + '.tmp';
  const fd = fs.openSync(temp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(temp, destination);
  } catch (error) {
    cleanUp(temp);
    throw error;
  }
}

export function saveDemoStore() {
  ensureLoaded();
  let locked = false;
  try {
    const next = Buffer.from(JSON.stringify(memoryStore, null, 2));
    parseStore(next);
    fs.writeFileSync(lock, '', { flag: 'wx', mode: 0o600 });
    locked = true;
    const current = fs.readFileSync(STORE_FILE);
    if (!current.equals(loadedBytes)) {
      throw Object.assign(new Error('Catalogue changed on disk'), { code: 'STORE_CHANGED' });
    }
    if (next.equals(current)) return;
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    const version = `demo-store-${Date.now()}-${crypto.randomUUID()}.json`;
    atomicWrite(path.join(backupDir, version), current);
    atomicWrite(STORE_FILE, next);
    loadedBytes = next;
  } catch (cause) {
    // Callers mutate a shared object before saving. Never serve unsaved changes.
    memoryStore = loadedBytes = null;
    throw storeError('save', cause);
  } finally {
    if (locked) cleanUp(lock);
  }
}

export function getDemoStore() {
  return ensureLoaded();
}

export function resetDemoStore() {
  ensureLoaded();
  memoryStore = linkLegacyOffers(createInitialDemoState());
  saveDemoStore();
  return memoryStore;
}

export function appendAuditLog(admin, action, entityType, entityId, summary) {
  const store = ensureLoaded();
  store.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    adminEmail: admin?.email || 'system',
    adminRole: admin?.role || 'system',
    action,
    entityType,
    entityId: String(entityId || ''),
    summary,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 200) {
    store.auditLogs.length = 200;
  }
  saveDemoStore();
}

export function verifyDemoPassword(plainPassword, storedHash) {
  return hashPassword(plainPassword) === storedHash;
}

export { hashPassword };
