import express from 'express';
import {z} from 'zod';
import {pool} from '../store/postgres.js';
import {CheckoutError, gateway, expireOrders, reserve, cancel, confirm, webhook} from '../store/razorpay.js';
import {shopperSession} from './customer.routes.js';
import {authenticateAdmin} from '../middleware/authenticate.js';
import {requireRole} from '../middleware/authorize.js';
import {PERMISSIONS} from '../config/roles.js';
import {blockPurchases} from '../middleware/previewGuard.js';
import {submissionLimiter} from '../middleware/rateLimiter.js';

const router=express.Router();
const api=gateway(process.env);
const uuid=z.string().uuid();
const input=z.object({
  requestId:uuid,expectedAmount:z.number().int().min(100).max(100000000),
  lines:z.array(z.object({id:z.string().min(1).max(120),qty:z.number().int().min(1).max(50)}).strict()).min(1).max(50)
}).strict();
const evidence=z.object({
  razorpay_payment_id:z.string().max(80),razorpay_order_id:z.string().max(80),razorpay_signature:z.string().length(64)
}).strict();
const run=handler=>async(req,res)=>{
  try{res.json(await handler(req));}
  catch(err){
    if(err instanceof CheckoutError)return res.status(err.status).json({message:err.message});
    if(err instanceof z.ZodError)return res.status(400).json({message:'Please check the order details.'});
    res.status(503).json({message:'Test checkout unavailable. Retry with the same cart to check for an existing reservation.'});
  }
};
router.use((req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(!api||!pool)return res.status(503).json({message:'Test payments are unavailable.'});
  next();
});
if(api&&pool&&process.env.NODE_ENV!=='test'){
  const sweep=()=>expireOrders(pool).catch(()=>console.warn('Test payment reservation cleanup delayed.'));
  setInterval(sweep,60000).unref();
}
router.post('/webhook',express.raw({type:'application/json',limit:'256kb'}),run(req=>
  webhook(pool,api,req.body,req.get('X-Razorpay-Signature'))));
router.get('/admin',authenticateAdmin,requireRole(...PERMISSIONS.VIEW_ORDERS),run(async()=>{
  const {rows}=await pool.query('SELECT id,status,amount,created_at FROM bazaar.payment_orders ORDER BY created_at DESC LIMIT 100');
  return {orders:rows};
}));
router.use(express.json({limit:'16kb'}),shopperSession,(req,res,next)=>{
  if(!req.shopper)return res.status(401).json({message:'Sign in to continue.'});
  next();
});
router.get('/history',run(async req=>{
  const {rows}=await pool.query('SELECT id,status,amount,items,created_at FROM bazaar.payment_orders WHERE shopper=$1 ORDER BY created_at DESC',[req.shopper.id]);
  return {orders:rows.map(order=>({
    orderNumber:order.id,status:order.status,orderStatus:'Razorpay test / '+order.status,createdAt:order.created_at,total:Number(order.amount)/100,
    items:order.items.map(({name,qty,unitPrice,options})=>({name,qty,unitPrice,selectedSize:options.selectedSize,selectedColour:options.selectedColour}))
  }))};
}));
router.post('/orders',blockPurchases,submissionLimiter,run(async req=>{
  const data=input.parse(req.body);
  await expireOrders(pool);
  return {...await reserve(pool,api,req.shopper.id,data),key:api.key};
}));
router.post('/:id/verify',submissionLimiter,run(req=>confirm(pool,api,req.shopper.id,uuid.parse(req.params.id),evidence.parse(req.body))));
router.post('/:id/cancel',submissionLimiter,run(req=>cancel(pool,req.shopper.id,uuid.parse(req.params.id))));
export default router;
