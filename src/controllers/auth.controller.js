const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const User = require('../models/User');

function showRegister(req, res) {
  res.render('auth/register', { title: 'Register', error: null });
}

function showLogin(req, res) {
  res.render('auth/login', { title: 'Login', error: null });
}

async function registerWeb(req, res, next) {
  try {
    const user = await createUser(req.body);
    req.login(user, (error) => {
      if (error) return next(error);
      return res.redirect('/dashboard');
    });
  } catch (error) {
    return res.status(400).render('auth/register', { title: 'Register', error: error.message });
  }
}

function loginWeb(req, res, next) {
  passport.authenticate('local', (error, user, info) => {
    if (error) return next(error);
    if (!user) {
      return res.status(401).render('auth/login', {
        title: 'Login',
        error: info?.message || 'Invalid email or password',
      });
    }

    return req.login(user, (loginError) => {
      if (loginError) return next(loginError);
      return res.redirect('/dashboard');
    });
  })(req, res, next);
}

function logoutWeb(req, res, next) {
  req.logout((error) => {
    if (error) return next(error);
    return res.redirect('/login');
  });
}

async function registerApi(req, res, next) {
  try {
    const user = await createUser(req.body);
    const token = createToken(user);
    return res.status(201).json({ user: publicUser(user), token });
  } catch (error) {
    return next(error);
  }
}

async function loginApi(req, res, next) {
  try {
    const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() });

    if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    return res.json({ user: publicUser(user), token: createToken(user) });
  } catch (error) {
    return next(error);
  }
}

function profileApi(req, res) {
  res.json({ user: publicUser(req.user) });
}

async function createUser(data) {
  if (!data.name || !data.email || !data.password) {
    throw new Error('Name, email, and password are required');
  }

  const email = data.email.toLowerCase();
  const exists = await User.exists({ email });

  if (exists) {
    throw new Error('Email is already registered');
  }

  const password = await bcrypt.hash(data.password, 10);
  return User.create({
    name: data.name,
    email,
    password,
    role: data.role || 'customer',
  });
}

function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'change_me', {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

module.exports = {
  loginApi,
  loginWeb,
  logoutWeb,
  profileApi,
  registerApi,
  registerWeb,
  showLogin,
  showRegister,
};
