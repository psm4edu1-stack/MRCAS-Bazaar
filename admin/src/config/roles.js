export const API_URL = import.meta.env.MODE === 'staging' ? 'http://127.0.0.1:5051/api/v1' : import.meta.env.MODE==='isolated' ? '/api/v1' : import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
export const CUSTOMER_URL = import.meta.env.MODE==='isolated' ? 'http://127.0.0.1:5183' : import.meta.env.VITE_CUSTOMER_URL || (import.meta.env.DEV ? 'http://localhost:5173' : '');

export const ROLE_BADGES = {
  cs_admin: {label:'Computer Science Admin',dept:'Computer Science',color:'bg-indigo-100 text-indigo-900'},
  super_admin: { label: 'Super Admin', dept: 'Computer Science', color: 'bg-navy-900 text-white' },
  cdft_admin: { label: 'CDFT Admin', dept: 'CDFT', color: 'bg-indigo-100 text-indigo-900' },
  viscom_admin: { label: 'VisCom Admin', dept: 'Visual Communication', color: 'bg-sky-100 text-sky-900' },
  marketing_admin: { label: 'Marketing Admin', dept: 'BBA Digital Marketing', color: 'bg-amber-100 text-amber-900' },
  accounts_admin: { label: 'Accounts Admin', dept: 'Accounts', color: 'bg-emerald-100 text-emerald-900' },
};

export const ADMIN_NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview',
    to: '/dashboard',
    roles: ['cs_admin','super_admin', 'cdft_admin', 'viscom_admin', 'marketing_admin', 'accounts_admin'],
  },
  {
    id: 'orders',
    label: 'Orders',
    to: '/orders',
    roles: ['super_admin', 'cdft_admin', 'accounts_admin'],
  },
  {
    id: 'products',
    label: 'Products',
    to: '/products',
    roles: ['super_admin', 'cdft_admin', 'viscom_admin', 'marketing_admin'],
  },
  {
    id: 'categories',
    label: 'Categories',
    to: '/categories',
    roles: ['super_admin', 'cdft_admin'],
  },
  {
    id: 'variants',
    label: 'Variants',
    to: '/variants',
    roles: ['super_admin', 'cdft_admin'],
  },
  {
    id: 'pricing',
    label: 'Pricing',
    to: '/pricing',
    roles: ['super_admin', 'cdft_admin'],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    to: '/inventory',
    roles: ['super_admin', 'cdft_admin'],
  },
  {
    id: 'offers',
    label: 'Offers',
    to: '/offers',
    roles: ['super_admin', 'marketing_admin'],
  },
  {
    id: 'bookings',
    label: 'Service Bookings',
    to: '/bookings',
    roles: ['super_admin', 'cdft_admin'],
  },
  {
    id: 'makers',
    label: 'Makers',
    to: '/makers',
    roles: ['super_admin', 'cdft_admin', 'viscom_admin'],
  },
  {
    id: 'banners',
    label: 'Banners',
    to: '/banners',
    roles: ['super_admin', 'marketing_admin', 'viscom_admin'],
  },
  {
    id: 'seo',
    label: 'SEO & Bestsellers',
    to: '/seo',
    roles: ['super_admin', 'marketing_admin'],
  },
  {
    id: 'coupons',
    label: 'Coupons',
    to: '/coupons',
    roles: ['super_admin', 'marketing_admin', 'accounts_admin'],
  },
  {
    id: 'reviews',
    label: 'Reviews',
    to: '/reviews',
    roles: ['super_admin', 'marketing_admin'],
  },
  {
    id: 'customers',
    label: 'Customers',
    to: '/customers',
    roles: ['super_admin', 'accounts_admin', 'marketing_admin'],
  },
  {
    id: 'reports',
    label: 'Analytics & Reports',
    to: '/reports',
    roles: ['super_admin', 'cdft_admin', 'marketing_admin', 'accounts_admin'],
  },
  {id:'custom-requests',label:'Enquiries',to:'/custom-requests',roles:['super_admin','marketing_admin','cdft_admin','accounts_admin']},
  {
    id: 'users',
    label: 'Users & Roles',
    to: '/users',
    roles: ['super_admin'],
  },
  {
    id: 'settings',
    label: 'Settings',
    to: '/settings',
    roles: ['super_admin'],
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs',
    to: '/audit-logs',
    roles: ['super_admin', 'accounts_admin'],
  },
];

export function hasRoleAccess(role, allowedRoles) {
  return Boolean(role && allowedRoles.includes(role));
}
