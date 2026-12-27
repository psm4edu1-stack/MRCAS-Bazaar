import sharp from '../server/node_modules/sharp/dist/index.mjs';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const demoDir = resolve(import.meta.dirname);
const pubDir = join(demoDir, 'public');
const backupDir = resolve(process.env.MRCAS_ASSET_BACKUP || join(demoDir, '..', '..', 'MRCAS-Bazaar-asset-backup'));

// Source directory: prefer external backup of untouched originals, fall back to client/public
const clientPub = join(demoDir, '..', 'client', 'public');
const srcPath = (rel) => {
  const b = join(backupDir, rel);
  if (existsSync(b)) return b;
  const c = join(clientPub, rel);
  if (existsSync(c)) return c;
  return join(pubDir, rel);
};

const ensureDir = (p) => mkdirSync(p, { recursive: true });
const fmtKB = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const report = [];
async function saveWebp(inputPath, outRel, { width, height, quality = 80, effort = 5, fit = 'inside', withoutEnlargement = true, maxBytes } = {}) {
  const outPath = join(pubDir, outRel);
  ensureDir(join(outPath, '..'));
  let q = quality;
  let buf;
  while (true) {
    let pipe = sharp(inputPath).rotate();
    if (width || height) pipe = pipe.resize({ width, height, fit, withoutEnlargement });
    buf = await pipe.webp({ quality: q, effort, smartSubsample: true }).toBuffer();
    if (!maxBytes || buf.length <= maxBytes || q <= 55) break;
    q -= 5;
  }
  writeFileSync(outPath, buf);
  const meta = await sharp(buf).metadata();
  const origBytes = statSync(inputPath).size;
  report.push({ file: outRel, origBytes, optBytes: buf.length, width: meta.width, height: meta.height, quality: q });
  console.log(`  ${outRel.padEnd(46)} ${meta.width}x${meta.height}  q=${q}  ${fmtKB(origBytes)} -> ${fmtKB(buf.length)}`);
  return meta;
}

async function savePng(inputPath, outRel, { width, height, compressionLevel = 9, palette = true, colours = 128 } = {}) {
  const outPath = join(pubDir, outRel);
  ensureDir(join(outPath, '..'));
  const buf = await sharp(inputPath)
    .resize({ width, height, fit: 'inside', withoutEnlargement: true })
    .png({ compressionLevel, palette, colours, effort: 10 })
    .toBuffer();
  writeFileSync(outPath, buf);
  const meta = await sharp(buf).metadata();
  const origBytes = statSync(inputPath).size;
  report.push({ file: outRel, origBytes, optBytes: buf.length, width: meta.width, height: meta.height, quality: 'png-p' });
  console.log(`  ${outRel.padEnd(46)} ${meta.width}x${meta.height}  PNG    ${fmtKB(origBytes)} -> ${fmtKB(buf.length)}`);
  return meta;
}

console.log('Optimizing MRCAS Bazaar interactive-demo images...');
console.log('Source backup:', backupDir);

// 1. Hero background (desktop + mobile)
await saveWebp(srcPath('images/hero/studio-craft-flatlay.png'), 'images/hero/studio-craft-flatlay.webp', {
  width: 1774, quality: 78, maxBytes: 220 * 1024,
});
await saveWebp(srcPath('images/hero/studio-craft-flatlay.png'), 'images/hero/studio-craft-flatlay-mobile.webp', {
  width: 960, quality: 74, maxBytes: 85 * 1024,
});

// 2. Brand logo (WebP < 30 KB) & favicon PNG (128x128 < 25 KB)
await saveWebp(srcPath('brand/mrcas-bazaar-logo-full.png'), 'brand/mrcas-bazaar-logo-full.webp', {
  width: 480, quality: 82, maxBytes: 28 * 1024,
});
await savePng(srcPath('brand/mrcas-bazaar-icon.png'), 'brand/mrcas-bazaar-icon.png', {
  width: 128, height: 128, colours: 128,
});

// 3. About campus photo (desktop + mobile)
await saveWebp(srcPath('bazaar/life-at-MRCAS.jpg'), 'bazaar/life-at-MRCAS.webp', {
  width: 1280, quality: 76, maxBytes: 120 * 1024,
});
await saveWebp(srcPath('bazaar/life-at-MRCAS.jpg'), 'bazaar/life-at-MRCAS-mobile.webp', {
  width: 720, quality: 72, maxBytes: 55 * 1024,
});

// 4. Four student styling service images (~580x435 WebP, 30-70 KB)
for (const name of ['mehendi', 'nail-art', 'hair-do', 'saree']) {
  await saveWebp(srcPath(`bazaar/${name}.png`), `bazaar/${name}.webp`, {
    width: 580, height: 435, fit: 'cover', quality: 76, maxBytes: 68 * 1024,
  });
}

// 5. Fourteen product photos: prefer highest-resolution original from backup (photos/*.webp vs bazaar/showcase/*.jpeg)
// Mapping verified 1:1 between original showcase/*.jpeg and catalogue photos/*.webp:
const showcaseToPhoto = {
  1: 6, 2: 7, 3: 14, 4: 3, 5: 1, 6: 2, 7: 4, 8: 5, 9: 8, 10: 9, 11: 13, 12: 11, 13: 12, 14: 10,
};
const photoToShowcase = Object.fromEntries(Object.entries(showcaseToPhoto).map(([s, p]) => [p, Number(s)]));

const photoMeta = {};
for (let i = 1; i <= 14; i++) {
  const sIdx = photoToShowcase[i];
  const showcaseFile = srcPath(`bazaar/showcase/${sIdx}.jpeg`);
  const webpFile = srcPath(`photos/${i}.webp`);
  const source = existsSync(showcaseFile) ? showcaseFile : webpFile;

  // Detail image (up to 1200px wide, never upscaled)
  const dMeta = await saveWebp(source, `photos/${i}.webp`, {
    width: 1200, quality: 78, maxBytes: 170 * 1024,
  });
  // Card & Hero showcase image (up to 600px wide, never upscaled)
  const cMeta = await saveWebp(source, `photos/${i}-small.webp`, {
    width: 600, quality: 75, maxBytes: 72 * 1024,
  });
  // Gallery thumbnail (up to 200px wide, never upscaled)
  await saveWebp(source, `photos/${i}-thumb.webp`, {
    width: 200, quality: 72, maxBytes: 24 * 1024,
  });
  photoMeta[i] = { w: dMeta.width, h: dMeta.height, cw: cMeta.width, ch: cMeta.height };
}

// 6. Remove unoptimized originals and duplicate bazaar/showcase/ inside interactive-demo/public
const removeIfExists = (rel) => {
  const p = join(pubDir, rel);
  if (existsSync(p)) rmSync(p, { recursive: true, force: true });
};
removeIfExists('images/hero/studio-craft-flatlay.png');
removeIfExists('brand/mrcas-bazaar-logo-full.png');
removeIfExists('bazaar/life-at-MRCAS.jpg');
removeIfExists('bazaar/showcase');
for (const name of ['mehendi', 'nail-art', 'hair-do', 'saree']) removeIfExists(`bazaar/${name}.png`);

// 7. Update interactive-demo/catalogue.json with thumbnail & width/height metadata (preserving all catalogue data)
const catPath = join(demoDir, 'catalogue.json');
const catalog = JSON.parse(readFileSync(catPath, 'utf8'));
for (const prod of catalog.products) {
  prod.images = prod.images.map((im) => {
    const m = String(im.url || '').match(/\/photos\/(\d+)\.webp$/);
    if (!m) return im;
    const id = Number(m[1]);
    const meta = photoMeta[id];
    return {
      url: `/photos/${id}.webp`,
      thumbnail: `/photos/${id}-small.webp`,
      thumb: `/photos/${id}-thumb.webp`,
      width: meta?.w,
      height: meta?.h,
      alt: im.alt || prod.name,
    };
  });
  prod.image = prod.images[0].url;
}
writeFileSync(catPath, JSON.stringify(catalog, null, 2));

const totalOpt = report.reduce((s, r) => s + r.optBytes, 0);
console.log(`\nDone! ${report.length} optimized files written. Total optimized image weight: ${(totalOpt / 1024 / 1024).toFixed(2)} MB (${Math.round(totalOpt / 1024)} KB)`);
writeFileSync(join(demoDir, 'optimization-report.json'), JSON.stringify(report, null, 2));
