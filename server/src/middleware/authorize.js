/**
 * Express Role-Based Access Control (RBAC) guard.
 * Usage: router.post('/products', authenticateAdmin, requireRole('super_admin', 'cdft_admin'), handler)
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.admin.role)) {
      return res.status(403).json({
        success: false,
        message: `Insufficient permissions for role '${req.admin.role}'.`,
      });
    }

    return next();
  };
}
