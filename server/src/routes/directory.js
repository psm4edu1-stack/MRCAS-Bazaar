import {randomUUID,randomBytes} from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import {ROLE_META,ALL_ADMIN_ROLES} from '../config/roles.js';
import {env} from '../config/env.js';
import {supabaseAdmin as db,isolatedAdminAuth} from '../config/supabase.js';
import {getDemoStore,appendAuditLog,hashPassword} from '../store/demoStore.js';
import {adminSessions} from '../store/adminSessions.js';
import {revokeDemoUser} from '../utils/demoToken.js';
import {recoveryTarget} from '../store/adminRecovery.js';

const router=Router();
const role=z.enum(ALL_ADMIN_ROLES);
const create=z.object({fullName:z.string().trim().min(2).max(80),email:z.string().trim().email().max(254).toLowerCase(),
  role,viewOnly:z.boolean(),password:z.string().min(12).max(128).optional()}).strict();
const change=z.object({role,viewOnly:z.boolean(),status:z.enum(['active','suspended','inactive'])}).strict();
const departments={super_admin:'CS',cs_admin:'CS',cdft_admin:'CDFT',marketing_admin:'BBA DM',viscom_admin:'VisCom',accounts_admin:'Accounts'};
const fields='id,full_name,email,role,department,is_active,view_only,suspended,access_version';
const present=u=>({id:u.id,fullName:u.full_name??u.fullName,email:u.email,role:u.role,
  department:u.department,viewOnly:u.view_only??u.viewOnly??false,
  status:(u.is_active??u.isActive)?'active':u.suspended?'suspended':'inactive'});
const run=fn=>async(req,res)=>{
  res.set('Cache-Control','no-store');
  const live=req.authMode==='supabase';
  if(live?(!db||process.env.ADMIN_DIRECTORY_ENABLED!=='true'):req.authMode!=='demo'||!env.allowDemo)
    return res.status(503).json({message:'Directory requires an approved database upgrade.'});
  try{await fn(req,res,live)}catch{
    res.status(503).json({message:'Directory operation unavailable. Refresh before retrying.'});
  }
};
async function directory(live){
  if(!live)return getDemoStore().adminUsers;
  const {data,error}=await db.from('admin_users').select(fields).order('full_name');
  if(error)throw error;
  return data;
}
router.get('/',run(async(req,res,live)=>{
  res.json({success:true,users:(await directory(live)).map(present),roleMeta:ROLE_META,demo:!live});
}));

async function save(req,live,user,action){
  if(live){
    const {error}=await db.rpc('manage_admin_access',{actor:req.admin.id,target:user.id,
      operation:action,expected:user.access_version??null,profile:{full_name:user.fullName,email:user.email,
        department:departments[user.role],role:user.role,view_only:user.viewOnly,status:user.status}});
    if(error)throw error;
    adminSessions.revokeUser(user.id);
  }else{
    const store=getDemoStore();
    const current=store.adminUsers.find(u=>u.id===user.id);
    const row={...user,department:ROLE_META[user.role].department,isActive:user.status==='active',suspended:user.status==='suspended'};
    if(current)Object.assign(current,row);
    else store.adminUsers.push(row);
    revokeDemoUser(user.id);
    appendAuditLog(req.admin,'ADMIN_'+action,'admin_user',user.id,
      [user.role,user.status,user.viewOnly?'view':'manage'].join(' / '));
  }
}
const redirect=()=>recoveryTarget(process.env.ADMIN_RECOVERY_ORIGIN,env.corsOrigins);
async function recover(email){
  const {error}=await isolatedAdminAuth().resetPasswordForEmail(email,{redirectTo:redirect()});
  if(error)throw error;
}
router.post('/',run(async(req,res,live)=>{
  const result=create.safeParse(req.body);
  if(!result.success||!!result.data.password===live||result.data.role==='super_admin'&&result.data.viewOnly)
    return res.status(400).json({message:'Invalid administrator details.'});
  const {password,...user}=result.data;
  if((await directory(live)).some(u=>u.email.toLowerCase()===user.email))
    return res.status(409).json({message:'Account already registered.'});
  user.status='active';
  if(live){
    if(!redirect())throw Error();
    // Create only a new Auth identity. Never link an existing customer by email.
    const {data,error}=await db.auth.admin.createUser({email:user.email,password:randomBytes(48).toString('hex'),email_confirm:true});
    if(error||!data?.user?.id)return res.status(409).json({message:'Cannot provision this address.'});
    user.id=data.user.id;
  }else{
    user.id=randomUUID();
    user.passwordHash=hashPassword(password);
  }
  await save(req,live,user,'CREATED');
  if(live)await recover(user.email);
  res.status(201).json({success:true,user:present(user)});
}));
async function update(req,res,live){
  const target=(await directory(live)).find(u=>u.id===req.params.id);
  if(!target)return res.sendStatus(404);
  const user=present(target);
  const action=req.method==='PATCH'?'UPDATED':req.params.action;
  if(user.id===req.admin.id&&action!=='REVOKED')return res.status(403).json({message:'Self modification is prohibited.'});
  if(!live&&action==='UPDATED'&&target.role==='super_admin'){
    const store=getDemoStore();
    const activeSupers=store.adminUsers.filter(u=>u.role==='super_admin'&&u.isActive&&u.viewOnly!==true).length;
    const demoted=user.role!=='super_admin'||user.status!=='active'||user.viewOnly===true;
    if(demoted&&activeSupers<=1)return res.status(403).json({message:'Cannot deactivate the last active Super Admin.'});
  }
  if(action==='UPDATED'){
    const result=change.safeParse(req.body);
    if(!result.success||result.data.role==='super_admin'&&result.data.viewOnly)return res.sendStatus(400);
    Object.assign(user,result.data);
  }else if(action==='RECOVERY'){
    if(!live||!redirect()||user.status!=='active')return res.sendStatus(409);
  }else if(action!=='REVOKED')return res.sendStatus(400);
  await save(req,live,{...user,access_version:target.access_version},action);
  if(action==='RECOVERY')await recover(user.email);
  res.json({success:true});
}
router.patch('/:id',run(update));
router.post('/:id/:action',run(update));
export default router;
