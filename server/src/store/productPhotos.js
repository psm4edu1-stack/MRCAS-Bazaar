import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from './demoStore.js';
import path from 'node:path';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { fail } from './catalogue.js';

export const folder = path.join(DATA_DIR,'product-media/');
const bucket = supabaseAdmin?.storage.from('product-media');
export const limit = env.PRODUCT_IMAGE_MB * 1024 * 1024;
const receive = multer({ limits:{ fileSize:limit, files:5, fields:1, parts:7, fieldSize:65536 } }).array('photos',5);

export function upload(req,res,next) {
  if (!req.is('multipart/form-data')) return next();
  receive(req,res,error => {
    if (error) return res.status(400).json({ message:'Upload up to five photos, each under ' + env.PRODUCT_IMAGE_MB + ' MB.' });
    try { req.body = JSON.parse(req.body.product ?? req.body.service); }
    catch { return res.status(400).json({ message:'Invalid upload form.' }); }
    next();
  });
}

async function put(key,buffer) {
  if (bucket) {
    const { error } = await bucket.upload(key,buffer,{ contentType:'image/webp',cacheControl:'31536000' });
    if (error) fail('Photo upload failed. Check product-media storage.',502);
    return bucket.getPublicUrl(key).data.publicUrl;
  }
  await mkdir(folder,{ recursive:true });
  await writeFile(folder+key,buffer,{ flag:'wx' });
  return 'http://localhost:' + env.PORT + '/product-media/' + key;
}

export async function cleanup(paths) {
  const keys = paths.filter(p => /^[a-f0-9-]{36}$/.test(p)).flatMap(p => [p+'.webp',p+'-small.webp']);
  if (!keys.length) return;
  try {
    if (bucket) {
      const { error } = await bucket.remove(keys);
      if (error) throw error;
    } else await Promise.all(keys.map(key => rm(folder+key,{force:true})));
  } catch { console.error('Product media cleanup needs retry:', keys); }
}

export async function gallery(input,existing,files,created) {
  const result = [];
  let index = 0;
  for (const { url,alt } of input) {
    let photo = existing.find(m => m.url === url);
    if (url && (!photo || result.some(m => m.url === url))) fail('Select an existing photo or upload a new file.');
    if (!url) {
      const file = files[index++];
      if (!file || !/\.(jpe?g|png|webp)$/i.test(file.originalname)) fail('Choose JPEG, PNG or WebP files.');
      const image = sharp(file.buffer,{ limitInputPixels:40000000, failOn:'warning' }).rotate();
      const meta = await image.metadata().catch(() => null);
      if (!meta || !['jpeg','png','webp'].includes(meta.format) || 'image/'+meta.format !== file.mimetype || meta.pages > 1)
        fail('Invalid or oversized photograph. Use a still JPEG, PNG or WebP.');
      const resize = width => image.clone().resize({ width, withoutEnlargement:true })
        .webp({ quality:88 }).toBuffer().catch(() => fail('Could not decode photograph.'));
      const path = randomUUID();
      created.push(path);
      photo = { path, url:await put(path+'.webp',await resize(1920)),
        thumbnail:await put(path+'-small.webp',await resize(480)) };
    }
    result.push({ ...photo, alt, order:result.length, primary:!result.length });
  }
  if (files.length !== index) fail('Each file needs its own description.');
  return result;
}
