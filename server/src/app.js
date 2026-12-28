import payments from './routes/payments.js';
import { folder } from './store/productPhotos.js';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

const app = express();

app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy:{ directives:{
  ...(process.env.RAZORPAY_TEST_ENABLED==='true'?{
    scriptSrc:["'self'",'https://checkout.razorpay.com'],
    frameSrc:["'self'",'https://*.razorpay.com'],
    connectSrc:["'self'",'https://*.razorpay.com']
  }:{}),
  imgSrc:["'self'",'https:','data:','blob:',...(!env.isProduction ? ['http://localhost:*'] : [])],
  fontSrc:["'self'",'https://fonts.gstatic.com'],
  styleSrc:["'self'","'unsafe-inline'",'https://fonts.googleapis.com'],
  ...(!env.isProduction ? {upgradeInsecureRequests:null} : {}),
} } }));
if (env.dataMode === 'demo_store') app.use('/product-media', express.static(folder, {
  immutable:true, maxAge:'1y', setHeaders:res => res.set('Cross-Origin-Resource-Policy','cross-origin'),
}));
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser tools (curl, server-to-server) or explicitly whitelisted origins
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

if(!env.stagingAdmin)app.use('/api/v1/payments',apiLimiter,payments);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.NODE_ENV !== 'test') {
  app.use(morgan(':method :status :response-time ms'));
}

app.use('/api/v1', apiLimiter, apiRoutes);

if (env.isProduction || env.localMarket) {
  const root=fileURLToPath(new URL('../../client/dist/',import.meta.url));
  app.use(express.static(root));
  app.get(/^(?!\/api(?:\/|$))[^.]*$/, (req,res)=>res.sendFile('index.html',{root}));
}
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
