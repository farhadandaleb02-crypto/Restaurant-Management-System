const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { canManageStaffRole, staffRolesFor } = require('../middlewares/role.middleware');

async function index(req, res, next) {
  try {
    const roles = staffRolesFor(req.user);
    const staff = await User.find({ role: { $in: roles } }).sort({ createdAt: -1 });

    res.render('staff/index', { title: 'Staff', staff });
  } catch (error) {
    next(error);
  }
}

function createForm(req, res) {
  res.render('staff/form', {
    title: 'Add Staff',
    staffUser: {},
    roles: staffRolesFor(req.user),
    action: '/staff',
    error: null,
  });
}

async function store(req, res, next) {
  try {
    const data = await staffData(req, true);
    await User.create(data);
    res.redirect('/staff');
  } catch (error) {
    renderFormError(req, res, 'Add Staff', '/staff', {}, error.message);
  }
}

async function editForm(req, res, next) {
  try {
    const staffUser = await findManageableStaff(req);

    res.render('staff/form', {
      title: 'Edit Staff',
      staffUser,
      roles: staffRolesFor(req.user),
      action: `/staff/${staffUser.id}?_method=PUT`,
      error: null,
    });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const staffUser = await findManageableStaff(req);
    const data = await staffData(req, false, staffUser);

    Object.assign(staffUser, data);
    await staffUser.save();
    res.redirect('/staff');
  } catch (error) {
    try {
      const staffUser = await User.findById(req.params.id);
      renderFormError(req, res, 'Edit Staff', `/staff/${req.params.id}?_method=PUT`, staffUser || {}, error.message);
    } catch (renderError) {
      next(error);
    }
  }
}

async function destroy(req, res, next) {
  try {
    const staffUser = await findManageableStaff(req);

    if (String(staffUser._id) === String(req.user._id)) {
      throw new Error('You cannot delete your own account.');
    }

    await staffUser.deleteOne();
    res.redirect('/staff');
  } catch (error) {
    next(error);
  }
}

async function apiIndex(req, res, next) {
  try {
    res.json(await User.find({ role: { $in: staffRolesFor(req.user) } }).select('-password').sort({ createdAt: -1 }));
  } catch (error) {
    next(error);
  }
}

async function apiShow(req, res, next) {
  try {
    const staffUser = await findManageableStaff(req);
    res.json(publicStaff(staffUser));
  } catch (error) {
    next(error);
  }
}

async function apiStore(req, res, next) {
  try {
    const staffUser = await User.create(await staffData(req, true));
    res.status(201).json(publicStaff(staffUser));
  } catch (error) {
    next(error);
  }
}

async function apiUpdate(req, res, next) {
  try {
    const staffUser = await findManageableStaff(req);
    Object.assign(staffUser, await staffData(req, false, staffUser));
    await staffUser.save();
    res.json(publicStaff(staffUser));
  } catch (error) {
    next(error);
  }
}

async function apiDestroy(req, res, next) {
  try {
    const staffUser = await findManageableStaff(req);

    if (String(staffUser._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own account.' });
    }

    await staffUser.deleteOne();
    return res.json({ message: 'Staff account deleted' });
  } catch (error) {
    return next(error);
  }
}

async function staffData(req, requirePassword, existingUser = null) {
  const { name, email, password, role } = req.body;

  if (!canManageStaffRole(req.user, role)) {
    throw staffError('You are not allowed to assign that staff role.', 403);
  }

  if (!name || !email) {
    throw staffError('Name and email are required.', 400);
  }

  if (requirePassword && !password) {
    throw staffError('Password is required.', 400);
  }

  const normalizedEmail = email.toLowerCase();
  const duplicate = await User.findOne({ email: normalizedEmail });

  if (duplicate && (!existingUser || String(duplicate._id) !== String(existingUser._id))) {
    throw staffError('Email is already in use.', 400);
  }

  const data = { name, email: normalizedEmail, role, isVerified: true };

  if (password) {
    data.password = await bcrypt.hash(password, 10);
  }

  return data;
}

async function findManageableStaff(req) {
  const staffUser = await User.findById(req.params.id);

  if (!staffUser) {
    const error = new Error('Staff account not found.');
    error.statusCode = 404;
    throw error;
  }

  if (staffUser.role === 'owner' || !canManageStaffRole(req.user, staffUser.role)) {
    const error = new Error('You are not allowed to manage this staff account.');
    error.statusCode = 403;
    throw error;
  }

  return staffUser;
}

function renderFormError(req, res, title, action, staffUser, message) {
  const staffValues = staffUser.toObject ? { ...staffUser.toObject(), id: staffUser.id } : staffUser;

  res.status(400).render('staff/form', {
    title,
    staffUser: { ...staffValues, ...req.body },
    roles: staffRolesFor(req.user),
    action,
    error: message,
  });
}

function publicStaff(staffUser) {
  return {
    id: staffUser.id,
    name: staffUser.name,
    email: staffUser.email,
    role: staffUser.role,
    createdAt: staffUser.createdAt,
  };
}

function staffError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

module.exports = {
  _test: {
    staffData,
  },
  apiDestroy,
  apiIndex,
  apiShow,
  apiStore,
  apiUpdate,
  createForm,
  destroy,
  editForm,
  index,
  store,
  update,
};
