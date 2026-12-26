import { supabasePublic } from '../config/supabase.js';

export async function requireCustomer(req, res, next) {
  const token = /^Bearer (\S+)$/.exec(req.get('Authorization') || '')?.[1];
  if (!token) return res.status(401).json({ success:false, message:'Please log in to continue.' });
  if (!supabasePublic) return res.status(503).json({ success:false, message:'Customer authentication is not configured.' });
  try {
    const { data, error } = await supabasePublic.auth.getUser(token);
    if (error || !data?.user?.id) return res.status(401).json({ success:false, message:'Please log in to continue.' });
    req.customer = { id: data.user.id };
    next();
  } catch (error) { next(error); }
}
