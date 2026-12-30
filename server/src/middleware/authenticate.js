import { env } from '../config/env.js';
import { supabaseAdmin, supabasePublic } from '../config/supabase.js';
import { getDemoStore } from '../store/demoStore.js';
import { verifyDemoToken } from '../utils/demoToken.js';

// Call only after Supabase has authenticated the JWT or issued it at login.
export async function activeSession(token, userId) {
  try {
    const { session_id, sub, exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
    if (sub !== userId || !session_id || !Number.isFinite(exp) || exp * 1000 <= Date.now()) return false;
    const { data, error } = await supabaseAdmin.rpc('admin_session_active', {
      session_uuid: session_id, user_uuid: userId,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

/**
 * Verifies the caller's authentication token (Supabase Auth JWT when configured,
 * or server-signed Demo Admin token in presentation mode) and resolves the active
 * admin user and role strictly from the server-side store.
 */
export async function authenticateAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token is required.',
      });
    }

    // Mode A: Live Supabase Auth
    if (env.isSupabaseConfigured && supabasePublic && supabaseAdmin) {
      const { data: userData, error: authError } = await supabasePublic.auth.getUser(token);
      if (authError || !userData?.user || !await activeSession(token, userData.user.id)) {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired Supabase authentication token.',
        });
      }

      const { data: adminRecord, error: adminError } = await supabaseAdmin
        .from('admin_users')
        .select('id, full_name, email, department, role, is_active')
        .eq('id', userData.user.id)
        .single();

      if (adminError || !adminRecord || !adminRecord.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Active administrator privileges are required.',
        });
      }

      req.admin = {
        id: adminRecord.id,
        fullName: adminRecord.full_name,
        email: adminRecord.email,
        department: adminRecord.department,
        role: adminRecord.role,
        isActive: adminRecord.is_active,
      };
      req.authMode = 'supabase';
      return next();
    }

    // Mode B: Clearly Labelled Server-Side Demo Store Auth (development/test only)
    if (!env.allowDemo) {
      return res.status(503).json({
        success: false,
        message: 'Authentication is not configured. Supabase Auth is required in this environment.',
      });
    }

    const decoded = verifyDemoToken(token);
    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired administrator session token.',
      });
    }

    const store = getDemoStore();
    const admin = store.adminUsers.find((u) => u.id === decoded.sub);
    if (!admin || !admin.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Administrator account is inactive or not found.',
      });
    }

    req.admin = {
      id: admin.id,
      fullName: admin.fullName,
      email: admin.email,
      department: admin.department,
      role: admin.role,
      isActive: admin.isActive,
      isDemo: true,
    };
    req.demoSessionId = decoded.sid;
    req.authMode = 'demo';
    return next();
  } catch (err) {
    return res.status(503).json({ success: false, message: 'Authentication unavailable.' });
  }
}
