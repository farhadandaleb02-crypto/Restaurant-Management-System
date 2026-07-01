const bcrypt = require('bcryptjs');

jest.mock('../src/models/User', () => ({
  exists: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../src/services/email.service', () => ({
  sendOtpEmail: jest.fn(),
}));

const User = require('../src/models/User');
const { sendOtpEmail } = require('../src/services/email.service');
const authController = require('../src/controllers/auth.controller');
const staffController = require('../src/controllers/staff.controller');

function responseMock() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

describe('email OTP registration security', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('registration creates an unverified customer', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (data) => ({ id: 'user-id', ...data }));

    const user = await authController._test.createCustomer({
      name: 'Customer',
      email: 'customer@example.com',
      password: 'secret123',
    });

    expect(user.role).toBe('customer');
    expect(user.isVerified).toBe(false);
    expect(await bcrypt.compare('secret123', user.password)).toBe(true);
  });

  test('role=owner still creates a customer', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (data) => ({ id: 'user-id', ...data }));

    const user = await authController._test.createCustomer({
      name: 'Customer',
      email: 'owner-request@example.com',
      password: 'secret123',
      role: 'owner',
    });

    expect(user.role).toBe('customer');
  });

  test('unverified customer cannot login', async () => {
    const password = await bcrypt.hash('secret123', 10);
    User.findOne.mockResolvedValue({
      id: 'user-id',
      name: 'Customer',
      email: 'customer@example.com',
      password,
      role: 'customer',
      isVerified: false,
    });

    const req = { body: { email: 'customer@example.com', password: 'secret123' } };
    const res = responseMock();
    const next = jest.fn();

    await authController.loginApi(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Please verify your email before logging in' });
  });

  test('correct OTP verifies customer and clears OTP data', async () => {
    const otpHash = await bcrypt.hash('123456', 10);
    const user = {
      email: 'customer@example.com',
      isVerified: false,
      otpHash,
      otpExpiresAt: new Date(Date.now() + 60000),
      otpAttempts: 0,
      save: jest.fn(),
    };
    User.findOne.mockResolvedValue(user);

    await authController._test.verifyOtp('customer@example.com', '123456');

    expect(user.isVerified).toBe(true);
    expect(user.otpHash).toBeUndefined();
    expect(user.otpExpiresAt).toBeUndefined();
    expect(user.otpAttempts).toBe(0);
    expect(user.save).toHaveBeenCalled();
  });

  test('incorrect OTP fails', async () => {
    const user = {
      email: 'customer@example.com',
      isVerified: false,
      otpHash: await bcrypt.hash('123456', 10),
      otpExpiresAt: new Date(Date.now() + 60000),
      otpAttempts: 0,
      save: jest.fn(),
    };
    User.findOne.mockResolvedValue(user);

    await expect(authController._test.verifyOtp('customer@example.com', '111111')).rejects.toThrow(
      'Incorrect verification code'
    );
    expect(user.otpAttempts).toBe(1);
  });

  test('expired OTP fails', async () => {
    User.findOne.mockResolvedValue({
      email: 'customer@example.com',
      isVerified: false,
      otpHash: await bcrypt.hash('123456', 10),
      otpExpiresAt: new Date(Date.now() - 1000),
      otpAttempts: 0,
      save: jest.fn(),
    });

    await expect(authController._test.verifyOtp('customer@example.com', '123456')).rejects.toThrow(
      'Verification code has expired'
    );
  });

  test('staff and owner accounts remain verified', async () => {
    User.findOne.mockResolvedValue(null);

    const staffData = await staffController._test.staffData(
      {
        user: { role: 'owner' },
        body: {
          name: 'Manager',
          email: 'manager@example.com',
          password: 'secret123',
          role: 'manager',
        },
      },
      true
    );

    const RealUser = jest.requireActual('../src/models/User');
    const owner = new RealUser({
      name: 'Owner',
      email: 'owner@example.com',
      password: 'secret123',
      role: 'owner',
    });

    expect(staffData.isVerified).toBe(true);
    expect(owner.isVerified).toBe(true);
  });

  test('resending sends a new OTP without returning or storing it in plain text', async () => {
    const user = {
      email: 'customer@example.com',
      isVerified: false,
      save: jest.fn(),
    };
    sendOtpEmail.mockResolvedValue();

    await authController._test.sendNewOtp(user);

    expect(sendOtpEmail).toHaveBeenCalledWith('customer@example.com', expect.stringMatching(/^[0-9]{6}$/));
    expect(user.otpHash).toBeTruthy();
    expect(user.otpHash).not.toBe(sendOtpEmail.mock.calls[0][1]);
  });
});
