const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const User = require('../models/User');
const { sendOtpEmail } = require('../services/email.service');

const OTP_EXPIRES_IN_MS = 10 * 60 * 1000;
const OTP_RESEND_WAIT_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function showRegister(req, res) {
  res.render('auth/register', { title: 'Register', error: null });
}

function showLogin(req, res) {
  res.render('auth/login', { title: 'Login', error: null });
}

async function registerWeb(req, res, next) {
  try {
    const { user, existingUnverified } = await prepareWebsiteCustomerRegistration(req.body);

    if (existingUnverified) {
      try {
        await resendOtp(user.email);
      } catch (resendError) {
        if (resendError.statusCode !== 429) {
          throw resendError;
        }

        req.session.otpMessage = resendError.message;
      }
    } else {
      await sendNewOtp(user);
    }

    return res.redirect(`/verify-otp?email=${encodeURIComponent(user.email)}`);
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
    const user = await createCustomer(req.body);
    await sendNewOtp(user);
    return res.status(201).json({
      message: 'Registration successful. Please verify your email with the OTP sent to your inbox.',
      user: publicUser(user),
    });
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

    if (user.isVerified === false) {
      return res.status(403).json({ message: 'Please verify your email before logging in' });
    }

    return res.json({ user: publicUser(user), token: createToken(user) });
  } catch (error) {
    return next(error);
  }
}

function showVerifyOtp(req, res) {
  const email = String(req.query.email || '').trim().toLowerCase();
  const message = req.session.otpMessage || null;
  req.session.otpMessage = null;

  res.render('auth/verify-otp', {
    title: 'Verify Account',
    email,
    error: null,
    message,
  });
}

async function verifyOtpWeb(req, res, next) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();

  try {
    const user = await verifyOtp(email, otp);

    return req.login(user, (error) => {
      if (error) {
        return next(error);
      }

      return res.redirect('/customer/dashboard');
    });
  } catch (error) {
    return res.status(400).render('auth/verify-otp', {
      title: 'Verify Account',
      email,
      error: error.message,
      message: null,
    });
  }
}

async function resendOtpWeb(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();

  try {
    await resendOtp(email);
    return res.render('auth/verify-otp', {
      title: 'Verify Account',
      email,
      error: null,
      message: 'A new verification code has been sent.',
    });
  } catch (error) {
    return res.status(400).render('auth/verify-otp', {
      title: 'Verify Account',
      email,
      error: error.message,
      message: null,
    });
  }
}

async function verifyOtpApi(req, res, next) {
  try {
    const user = await verifyOtp(req.body.email, req.body.otp);
    return res.json({ message: 'Account verified successfully', user: publicUser(user), token: createToken(user) });
  } catch (error) {
    return next(error);
  }
}

async function resendOtpApi(req, res, next) {
  try {
    await resendOtp(req.body.email);
    return res.json({ message: 'A new verification code has been sent.' });
  } catch (error) {
    return next(error);
  }
}

function profileApi(req, res) {
  res.json({ user: publicUser(req.user) });
}

async function createCustomer(data) {
  if (!data.name || !data.email || !data.password) {
    throw new Error('Name, email, and password are required');
  }

  const email = String(data.email).trim().toLowerCase();
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new Error('Email is already registered');
  }

  const password = await bcrypt.hash(data.password, 10);
  return User.create({
    name: data.name,
    email,
    password,
    role: 'customer',
    isVerified: false,
    otpAttempts: 0,
  });
}

async function prepareWebsiteCustomerRegistration(data) {
  if (!data.name || !data.email || !data.password) {
    throw new Error('Name, email, and password are required');
  }

  const email = String(data.email).trim().toLowerCase();
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    if (existingUser.role === 'customer' && existingUser.isVerified === false) {
      return { user: existingUser, existingUnverified: true };
    }

    throw new Error('Email is already registered.');
  }

  return { user: await createCustomer(data), existingUnverified: false };
}

async function sendNewOtp(user) {
  const otp = generateOtp();
  user.otpHash = await bcrypt.hash(otp, 10);
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRES_IN_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date();
  await user.save();
  await sendOtpEmail(user.email, otp);
}

async function verifyOtp(email, otp) {
  const user = await findUserForOtp(email);

  if (user.isVerified) {
    return user;
  }

  if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
    throw authError('Verification code has expired. Please request a new one.', 400);
  }

  if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
    throw authError('Too many incorrect attempts. Please request a new verification code.', 400);
  }

  const isMatch = await bcrypt.compare(String(otp || ''), user.otpHash);

  if (!isMatch) {
    user.otpAttempts += 1;
    await user.save();
    throw authError('Incorrect verification code. Please try again.', 400);
  }

  user.isVerified = true;
  user.otpHash = undefined;
  user.otpExpiresAt = undefined;
  user.otpAttempts = 0;
  user.otpLastSentAt = undefined;
  await user.save();

  return user;
}

async function resendOtp(email) {
  const user = await findUserForOtp(email);

  if (user.isVerified) {
    throw authError('This account is already verified.', 400);
  }

  if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_WAIT_MS) {
    throw authError('Please wait 60 seconds before requesting another code.', 429);
  }

  await sendNewOtp(user);
}

async function findUserForOtp(email) {
  if (!email) {
    throw authError('Email is required.', 400);
  }

  const user = await User.findOne({ email: String(email).toLowerCase() });

  if (!user) {
    throw authError('No account was found for that email address.', 404);
  }

  return user;
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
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
    isVerified: user.isVerified !== false,
  };
}

function authError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

module.exports = {
  _test: {
    createCustomer,
    prepareWebsiteCustomerRegistration,
    resendOtp,
    sendNewOtp,
    verifyOtp,
  },
  loginApi,
  loginWeb,
  logoutWeb,
  profileApi,
  registerApi,
  registerWeb,
  resendOtpApi,
  resendOtpWeb,
  showLogin,
  showRegister,
  showVerifyOtp,
  verifyOtpApi,
  verifyOtpWeb,
};
