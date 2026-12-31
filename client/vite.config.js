import { publicEnvGuard } from '../publicEnvGuard.mjs';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Only static routes with known public content. Catalogue URLs need a verified feed.
const publicPaths = ['/', '/shop', '/about', '/makers', '/contact', '/services', '/policies'];

function storefrontHead(site) {
  return {
    name: 'storefront-head',
    transformIndexHtml() {
      const tags = [];
      if (!site) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } });
      // Match CampusHero.css. The background is the measured LCP element.
      // Keep the slideshow's own image scheduling and avoid hints on other routes.
      tags.push({
        // Evaluate after the viewport meta tag to avoid a desktop fetch on phones.
        tag: 'script', injectTo: 'head',
        children: `if (location.pathname === '/') {
          const mobile = matchMedia('(max-width:800px) and (orientation:portrait)').matches;
          const hint = document.createElement('link');
          hint.rel = 'preload';
          hint.as = 'image';
          hint.href = '/images/hero/studio-craft-flatlay' + (mobile ? '-mobile' : '') + '.webp';
          hint.fetchPriority = 'high';
          document.head.appendChild(hint);
        }`,
      });
      return tags;
    },
    generateBundle() {
      // Crawlers must be able to read noindex on preview and private pages.
      const policy = 'User-agent: *\nAllow: /\n' + (site ? 'Sitemap: ' + site + '/sitemap.xml\n' : '');
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: policy });
      if (!site) return;
      const urls = publicPaths.map(path => '<url><loc>' + site + path + '</loc></url>').join('\n');
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n',
      });
    },
  };
}

// Remove unreferenced duplicate source PNG/JPG files from dist/ only (source assets stay intact).
const unusedDistAssets = [
  'bazaar/mehendi.png', 'bazaar/nail-art.png', 'bazaar/hair-do.png', 'bazaar/saree.png',
  'bazaar/life-at-MRCAS.jpg', 'bazaar/p2-1.jpg', 'bazaar/p5-1.jpg', 'bazaar/p7-1.jpg',
  'bazaar/showcase', 'brand/mrcas-bazaar-logo-full.png',
  'images/hero/studio-craft-flatlay.png', 'images/hero/denim-embroidered-accessories.jpg',
  'images/hero/pearl-waist-chain.jpg', 'images/hero/wire-wrapped-jewellery-set.jpg',
];
function pruneDuplicateDistAssets() {
  return {
    name: 'prune-duplicate-dist-assets',
    closeBundle() {
      const distRoot = join(import.meta.dirname, 'dist');
      for (const rel of unusedDistAssets) {
        rmSync(join(distRoot, rel), { recursive: true, force: true });
      }
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const { VITE_API_URL, VITE_SITE_URL } = loadEnv(mode, import.meta.dirname, 'VITE_');
  const site = command === 'build' && mode === 'production' && process.env.VERCEL_ENV === 'production'
    ? VITE_SITE_URL : undefined;
  const preview = mode==='readonly';
  const marketplace = command==='serve' && !VITE_API_URL &&
    existsSync(new URL('../server/.env.staging-admin.local',import.meta.url)) &&
    !existsSync(new URL('../server/.env',import.meta.url));
  return {
    define: { 'import.meta.env.VITE_READ_ONLY_PREVIEW': JSON.stringify(String(preview)) },
    plugins: [publicEnvGuard, storefrontHead(site), pruneDuplicateDistAssets(), react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        [preview ? '^/api/v1/storefront$' : '/api']: {
          target: mode==='isolated' ? 'http://127.0.0.1:5080' : preview ? 'http://127.0.0.1:5050' : marketplace ? 'http://127.0.0.1:5052' : 'http://127.0.0.1:5000',
          changeOrigin: true,
        },
      },
    },
  };
});
