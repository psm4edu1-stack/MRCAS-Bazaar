import { ALL_ADMIN_ROLES } from '../config/roles.js';
import { env } from '../config/env.js';
import { supabaseAdmin, supabasePublic, isolatedAdminAuth } from '../config/supabase.js';
import { getDemoStore } from '../store/demoStore.js';
import { verifyDemoToken } from '../utils/demoToken.js';

import { adminSessions } from '../store/adminSessions.js';

/**
 * Verifies the caller's authentication token (opaque handle for Supabase Auth,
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
      const session=await adminSessions.verify(token,isolatedAdminAuth());
      if (!session) {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired Supabase authentication token.',
        });
      }

      const { data: adminRecord, error: adminError } = await supabaseAdmin
        .from('admin_users')
        .select('*')
        .eq('id', session.id)
        .single();

      if (adminError || !adminRecord || adminRecord.id!==session.id || !adminRecord.is_active || !ALL_ADMIN_ROLES.includes(adminRecord.role) || session.version!==adminRecord.access_version || !session.valid()) {
        session.revoke();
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
        viewOnly:adminRecord.view_only===true,
        isActive: adminRecord.is_active,
      };
      req.adminSession=session;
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
    if (!admin || !ALL_ADMIN_ROLES.includes(admin.role) || !admin.isActive) {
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
      viewOnly:admin.viewOnly===true,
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
