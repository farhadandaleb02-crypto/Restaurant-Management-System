function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      if (req.originalUrl.startsWith('/api')) {
        return res.status(403).json({ message: 'Forbidden' });
      }

      return res.status(403).render('error', {
        title: 'Forbidden',
        message: 'You do not have permission to perform this action.',
      });
    }

    return next();
  };
}

function staffRolesFor(user) {
  if (!user) return [];
  if (user.role === 'owner') return ['manager', 'waiter', 'kitchen'];
  if (user.role === 'manager') return ['waiter', 'kitchen'];
  return [];
}

function canManageStaffRole(user, role) {
  return staffRolesFor(user).includes(role);
}

module.exports = { canManageStaffRole, requireRoles, staffRolesFor };
