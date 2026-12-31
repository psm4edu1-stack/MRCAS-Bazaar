import { folder } from './store/productPhotos.js';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

const app = express();

// Host one SPA alongside the production API on each site's own origin.
const site = env.isProduction && process.env.BAZAAR_SITE;
if (site && (!['client', 'admin'].includes(site) || env.vpsPeer)) {
  throw Error('Invalid hosted site.');
}
const webRoot = site && fileURLToPath(new URL(`../../${site}/dist/`, import.meta.url));
const scriptSrc = ["'self'"];
if (webRoot) {
  const html = readFileSync(webRoot + 'index.html', 'utf8');
  // The storefront's Vite plugin injects a small hero preload script.
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const hash = createHash('sha256').update(match[1]).digest('base64');
    scriptSrc.push(`'sha256-${hash}'`);
  }
}

// Trust only the immediate ingress. Never trust an arbitrary forwarded chain.
app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy:{ directives:{
  scriptSrc,
  ...(webRoot ? { connectSrc: ["'self'"] } : {}),
  imgSrc:["'self'",'https:','data:','blob:',...(!env.isProduction ? ['http://localhost:*'] : [])],
  fontSrc:["'self'",'https://fonts.gstatic.com'],
  styleSrc:["'self'","'unsafe-inline'",'https://fonts.googleapis.com'],
  ...(!env.isProduction ? {upgradeInsecureRequests:null} : {}),
} } }));
if (env.dataMode === 'demo_store') app.use('/product-media', express.static(folder, {
  immutable:true, maxAge:'1y', setHeaders:res => res.set('Cross-Origin-Resource-Policy','cross-origin'),
}));
app.use((req, res, next) => {
  if (env.isProduction) res.set('Cache-Control', 'private, no-store');
  const origin = req.get('Origin');
  if (origin !== undefined && !env.corsOrigins.includes(origin)) {
    return res.status(403).json({ success: false, message: 'Origin not allowed.' });
  }
  next();
});
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
  })
);

if(env.isolatedDev)app.use('/api/v1/admin',(req,res,next)=>{
  if(['GET','HEAD'].includes(req.method)||req.path.startsWith('/auth/'))return next();
  res.status(503).json({message:'Hosted administration is read-only during parallel development.'});
});
if (env.isProduction) {
  // public.routes.js still writes legacy design requests to SQLite. The
  // authenticated PostgreSQL route is separate. Preserve Supabase Auth
  // password recovery for administrators when email recovery is enabled.
  app.post('/api/v1/custom-requests', (req, res) =>
    res.status(503).json({ success: false, message: 'Operation unavailable.' }));
}
if(env.vpsPeer)app.use((req,res,next)=>['GET','HEAD'].includes(req.method)
  ? next() : res.status(503).json({message:'Read-only preview.'}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.NODE_ENV !== 'test') {
  app.use(morgan(':method :status :response-time ms'));
}

app.use('/api/v1', apiLimiter, apiRoutes);

if (webRoot) {
  app.use((req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.set('Permissions-Policy', 'payment=(), microphone=(), geolocation=()');
    next();
  });
  const assets = express.static(webRoot, { redirect: false });
  app.use((req, res, next) => {
    if (/^\/api(?:\/|$)/i.test(req.path)) return next();
    assets(req, res, next);
  });
  app.get(/^(?!\/api(?:\/|$))[^.]*$/i, (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.sendFile('index.html', { root: webRoot });
  });
}

if (env.localMarket) {
  const root=fileURLToPath(new URL('../../client/dist/',import.meta.url));
  app.use(express.static(root));
  app.get(/^(?!\/api(?:\/|$))[^.]*$/, (req,res)=>res.sendFile('index.html',{root}));
}
if (env.isProduction) {
  app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));
}
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
