import {basename} from 'node:path';
import {verifyHostedBuild} from './deployment/phase6/proxy.mjs';
﻿// Run before either Vite app serves code or emits a browser bundle.
const publicSettings = new Set([
  'VITE_API_URL', 'VITE_CUSTOMER_URL', 'VITE_SITE_URL', 'VITE_CONTACT_PHONE',
  'VITE_WHATSAPP_NUMBER', 'VITE_UPI_ID',
  'VITE_READ_ONLY_PREVIEW', 'VITE_RAZORPAY_TEST', 'VITE_UPI_QR_PATH',
  'VITE_POLL_ONLY',
]);

export const publicEnvGuard = {
  name: 'reject-private-supabase-keys',
  config(_, { command, mode }) {
    if (command === 'build' && mode === 'production') {
      return { define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api/v1') } };
    }
  },
  configResolved({ env, command, mode, root }) {
    const production = command === 'build' && mode === 'production';
    if(production && root && (process.env.VERCEL==='1'||process.env.VERCEL_ENV)){
      if(!['production','preview'].includes(process.env.VERCEL_ENV))throw Error('Missing Vercel stage.');
      verifyHostedBuild(root,basename(root),{...process.env,...env});
    }
    for (const [name, value] of Object.entries(env)) {
      if (!name.startsWith('VITE_')) continue;
      let role;
      try {
        role = JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString()).role;
      } catch {
        // Most settings are not legacy JWT keys.
      }
      if (!publicSettings.has(name) || /sb_secret_|postgres(ql)?:\/\/|rzp_(live|test)_|^re_[\w-]{10,}|:\/\/[^/\s]*@/i.test(value) ||
          role) {
        throw Error('Remove private credentials from ' + name + ' before running Vite.');
      }
      if (!value) continue;
      if (name === 'VITE_UPI_QR_PATH' && !/^\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp)$/i.test(value)) {
        throw Error('Use a local static image path for VITE_UPI_QR_PATH.');
      }
      if (name === 'VITE_UPI_ID' && !/^[\w.-]+@[a-z0-9.-]+$/i.test(value)) {
        throw Error('Check the approved VITE_UPI_ID.');
      }
      if (name === 'VITE_WHATSAPP_NUMBER' && !/^\+?[1-9]\d{7,14}$/.test(value)) {
        throw Error('Use an international number for VITE_WHATSAPP_NUMBER.');
      }
      if (!production) continue;
      if (name === 'VITE_API_URL' && value !== '/api/v1') throw Error('Use same-origin /api/v1.');
      if (name === 'VITE_RAZORPAY_TEST' && value !== 'false') throw Error('Disable payment testing.');
      if (['VITE_CUSTOMER_URL', 'VITE_SITE_URL'].includes(name)) {
        if (!URL.canParse(value) || !value.startsWith('https://') || new URL(value).origin !== value) {
          throw Error(name + ' must be an HTTPS origin without a trailing slash.');
        }
      }
    }
  },
};
