export const ADMIN_ROLES = Object.freeze({
  CS_ADMIN: 'cs_admin',
  SUPER_ADMIN: 'super_admin',
  CDFT_ADMIN: 'cdft_admin',
  VISCOM_ADMIN: 'viscom_admin',
  MARKETING_ADMIN: 'marketing_admin',
  ACCOUNTS_ADMIN: 'accounts_admin',
});

export const ALL_ADMIN_ROLES = Object.freeze(Object.values(ADMIN_ROLES));

export const ROLE_META = Object.freeze({
  cs_admin: {label:'Computer Science Admin',department:'Computer Science',summary:'Technical settings and aggregate system monitoring.'},
  super_admin: {
    label: 'Super Admin',
    department: 'Computer Science',
    summary: 'Full platform control, user & role governance, settings, and audit logs.',
  },
  cdft_admin: {
    label: 'CDFT Admin',
    department: 'Costume Designing & Fashion Technology',
    summary: 'Product creation, variants, pricing, inventory, order fulfilment, custom quotes & bookings.',
  },
  viscom_admin: {
    label: 'VisCom Admin',
    department: 'Visual Communication',
    summary: 'Product photography, image/video uploads, alt text, maker photos & banner visuals.',
  },
  marketing_admin: {
    label: 'Marketing Admin',
    department: 'BBA Digital Marketing',
    summary: 'SEO fields, offers, banners, coupons, bestsellers, reviews & anonymised analytics.',
  },
  accounts_admin: {
    label: 'Accounts Admin',
    department: 'Accounts',
    summary: 'Revenue dashboard, UPI verification, payment/refund statuses, reports & CSV export.',
  },
});

export const PERMISSIONS = Object.freeze({
  VIEW_TECHNICAL: ['super_admin','cs_admin'],
  VIEW_OVERVIEW: ['cs_admin','super_admin', 'cdft_admin', 'viscom_admin', 'marketing_admin', 'accounts_admin'],
  VIEW_REVENUE: ['super_admin', 'accounts_admin'],
  VIEW_PRODUCTS: ['super_admin', 'cdft_admin', 'viscom_admin', 'marketing_admin', 'accounts_admin'],
  CREATE_PRODUCT: ['super_admin', 'cdft_admin'],
  EDIT_PRODUCT_CORE: ['super_admin', 'cdft_admin'],
  DELETE_PRODUCT: ['super_admin'],
  MANAGE_MEDIA: ['super_admin', 'viscom_admin'],
  MANAGE_SEO_BESTSELLER: ['super_admin', 'marketing_admin'],
  MANAGE_PRICING: ['super_admin', 'cdft_admin'],
  MANAGE_INVENTORY: ['super_admin', 'cdft_admin'],
  MANAGE_CATEGORIES: ['super_admin', 'cdft_admin'],
  VIEW_ORDERS: ['super_admin', 'cdft_admin', 'accounts_admin'],
  UPDATE_ORDER_FULFILMENT: ['super_admin', 'cdft_admin'],
  UPDATE_ORDER_PAYMENT: ['super_admin', 'accounts_admin'],
  EXPORT_FINANCIAL_CSV: ['super_admin', 'accounts_admin'],
  MANAGE_CUSTOM_REQUESTS: ['super_admin', 'cdft_admin'],
  VIEW_ENQUIRIES: ['super_admin','marketing_admin','cdft_admin','accounts_admin'],
  VIEW_CUSTOM_ADVANCES: ['super_admin', 'cdft_admin', 'accounts_admin'],
  MANAGE_BOOKINGS: ['super_admin', 'cdft_admin'],
  MANAGE_BLOCKED_DATES: ['super_admin', 'cdft_admin'],
  MANAGE_SERVICE_PRICING: ['super_admin', 'cdft_admin'],
  MANAGE_OFFERS: ['super_admin', 'marketing_admin'],
  MANAGE_BANNERS: ['super_admin', 'marketing_admin', 'viscom_admin'],
  MANAGE_COUPONS: ['super_admin', 'marketing_admin'],
  VIEW_COUPON_STATS: ['super_admin', 'marketing_admin', 'accounts_admin'],
  MODERATE_REVIEWS: ['super_admin', 'marketing_admin'],
  MANAGE_MAKERS: ['super_admin', 'cdft_admin', 'viscom_admin'],
  VIEW_CUSTOMERS_FULL: ['super_admin', 'accounts_admin'],
  VIEW_CUSTOMER_STATS: ['super_admin', 'marketing_admin'],
  VIEW_REPORTS: ['super_admin', 'cdft_admin', 'marketing_admin', 'accounts_admin'],
  MANAGE_USERS: ['super_admin'],
  MANAGE_SETTINGS: ['super_admin'],
  VIEW_AUDIT_LOGS: ['super_admin', 'accounts_admin'],
});
