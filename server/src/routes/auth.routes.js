import {recoveryTarget,requestReset,resetFields,finishReset} from '../store/adminRecovery.js';
import rateLimit from 'express-rate-limit';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ROLE_META } from '../config/roles.js';
import { supabaseAdmin, supabasePublic, isolatedAdminAuth } from '../config/supabase.js';
import { adminSessions } from '../store/adminSessions.js';
import { authenticateAdmin } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { appendAuditLog, getDemoStore, verifyDemoPassword } from '../store/demoStore.js';
import { revokeDemoSession, signDemoToken } from '../utils/demoToken.js';

const router = Router();
router.use(['/login','/forgot-password','/reset-password'],rateLimit({
  windowMs:15*60*1000,limit:15,skipSuccessfulRequests:false,
  standardHeaders:true,legacyHeaders:false,
  message:{message:'Please wait before another authentication attempt.'}
}));

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
  rememberMe: z.boolean().optional().default(true),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const DEMO_PASSWORDS_FOR_DISPLAY = {
  'superadmin@mrcas.edu.in': 'Mrcas@2026',
  'cdft@mrcas.edu.in': 'Cdft@2026',
  'viscom@mrcas.edu.in': 'Viscom@2026',
  'marketing@mrcas.edu.in': 'Marketing@2026',
  'accounts@mrcas.edu.in': 'Accounts@2026',
};

router.get('/mode', (req, res) => {
  res.json({
    success: true,
    authMode: env.authMode,
    dataMode: env.dataMode,
    allowDemo: env.allowDemo,
    isDemoOnly: !env.isSupabaseConfigured && env.allowDemo,
  });
});

router.get('/demo-accounts', (req, res) => {
  if (!env.allowDemo || env.isSupabaseConfigured) {
    return res.status(404).json({
      success: false,
      message: 'Demo accounts are disabled in this environment.',
    });
  }

  const store = getDemoStore();
  const accounts = store.adminUsers
    .filter((u) => u.isActive && DEMO_PASSWORDS_FOR_DISPLAY[u.email])
    .map((u) => ({
      fullName: u.fullName,
      email: u.email,
      demoPassword: DEMO_PASSWORDS_FOR_DISPLAY[u.email],
      department: u.department,
      role: u.role,
      roleLabel: ROLE_META[u.role]?.label || u.role,
      summary: ROLE_META[u.role]?.summary || '',
    }));

  return res.json({
    success: true,
    isDemoOnly: true,
    notice: 'Presentation demo accounts only. Not for production use.',
    accounts,
  });
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password, rememberMe } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    if (env.isSupabaseConfigured && supabasePublic && supabaseAdmin) {
      const { data, error } = await isolatedAdminAuth().signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error || !data?.session?.access_token || !data?.user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password.',
        });
      }

      const { data: adminRecord, error: adminErr } = await supabaseAdmin
        .from('admin_users')
        .select('id, full_name, email, department, role, is_active')
        .eq('id', data.user.id)
        .single();

      if (adminErr || !adminRecord || adminRecord.id!==data.user.id || !adminRecord.is_active || !Object.hasOwn(ROLE_META,adminRecord.role)) {
        return res.status(403).json({
          success: false,
          message: 'This account does not have active administrator access.',
        });
      }

      let handle;
      try{
        handle=adminSessions.issue(data.session,data.user.id);
        if(!await adminSessions.verify(handle,isolatedAdminAuth()))throw Error();
      }catch {
        return res.status(503).json({ success: false, message: 'Cannot verify session.' });
      }
      return res.json({
        success: true,
        authMode: 'supabase',
        dataMode: 'supabase',
        token: handle,
        admin: {
          id: adminRecord.id,
          fullName: adminRecord.full_name,
          email: adminRecord.email,
          department: adminRecord.department,
          role: adminRecord.role,
          roleLabel: ROLE_META[adminRecord.role]?.label || adminRecord.role,
        },
      });
    }

    // Demo Store Authentication (development/test only — never in production)
    if (!env.allowDemo) {
      return res.status(503).json({
        success: false,
        message: 'Demo authentication is disabled. Use Supabase Auth credentials.',
      });
    }

    const store = getDemoStore();
    const admin = store.adminUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!admin || !verifyDemoPassword(password, admin.passwordHash)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!admin.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This administrator account has been deactivated by Super Admin.',
      });
    }

    const token = signDemoToken(admin, rememberMe ? 72 : 8);
    appendAuditLog(
      admin,
      'ADMIN_LOGIN',
      'auth',
      admin.id,
      `${admin.fullName} (${admin.role}) signed in to Administration Portal (Demo Auth).`
    );

    return res.json({
      success: true,
      authMode: 'demo',
      dataMode: 'demo_store',
      isDemoOnly: true,
      token,
      admin: {
        id: admin.id,
        fullName: admin.fullName,
        email: admin.email,
        department: admin.department,
        role: admin.role,
        roleLabel: ROLE_META[admin.role]?.label || admin.role,
        isDemo: true,
      },
    });
  } catch (err) {
    return next(err);
  }
});

const target=()=>env.isSupabaseConfigured && supabaseAdmin &&
  recoveryTarget(process.env.ADMIN_RECOVERY_ORIGIN,env.corsOrigins);

router.post('/forgot-password',validate(forgotSchema),(req,res)=>{
  const redirectTo=target();
  res.set('Cache-Control','no-store').json({success:true,
    message:'If recovery is available for this account, check your inbox. Otherwise contact the college administrator.'});
  if(redirectTo){
    // Keep provider latency and account existence out of the HTTP response.
    Promise.resolve().then(()=>requestReset(supabaseAdmin,isolatedAdminAuth(),
      req.body.email.trim().toLowerCase(),redirectTo)).catch(()=>console.warn('Admin recovery request failed.'));
  }
});

router.post('/reset-password',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const link=target();
  const fields=resetFields.safeParse(req.body);
  if(link && req.get('Origin')===new URL(link).origin && req.is('application/json') && fields.success){
    try{
      if(await finishReset(supabaseAdmin,isolatedAdminAuth(),adminSessions,fields.data))
        return res.json({success:true});
    }catch{console.warn('Admin recovery could not complete.')}
  }
  return res.status(400).json({success:false,message:'Unable to reset password. Request a new link.'});
});

router.get('/me', authenticateAdmin, (req, res) => {
  res.json({
    success: true,
    authMode: req.authMode,
    dataMode: env.dataMode,
    admin: {
      ...req.admin,
      roleLabel: ROLE_META[req.admin.role]?.label || req.admin.role,
      summary: ROLE_META[req.admin.role]?.summary || '',
    },
  });
});

router.post('/logout', authenticateAdmin, async (req, res, next) => {
  if (req.authMode === 'supabase') {
    try {
      const token = req.adminSession.access;
      req.adminSession.revoke();
      const { error } = await supabaseAdmin.auth.admin.signOut(token, 'local');
      if (error) throw error;
    } catch {
      return res.status(503).json({ success: false, message: 'Session revocation failed.' });
    }
  } else {
    revokeDemoSession(req.demoSessionId);
    try {
      appendAuditLog(
        req.admin,
        'ADMIN_LOGOUT',
        'auth',
        req.admin.id,
        `${req.admin.fullName} signed out.`
      );
    } catch (error) { return next(error); }
  }
  res.json({ success: true, message: 'Signed out successfully.' });
});

export default router;
