jest.mock('../src/models/User', () => ({
  exists: jest.fn(),
  create: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
}));

jest.mock('../src/services/email.service', () => ({
  sendOtpEmail: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { sendOtpEmail } = require('../src/services/email.service');

describe('website registration redirect', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('successful website registration redirects to verify OTP page with encoded email', async () => {
    const email = 'customer+test@example.com';
    const createdUser = {
      id: 'user-id',
      name: 'Customer',
      email,
      role: 'customer',
      isVerified: false,
      save: jest.fn(),
    };

    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue(createdUser);
    sendOtpEmail.mockResolvedValue();

    const response = await request(app)
      .post('/register')
      .type('form')
      .send({ name: 'Customer', email, password: 'secret123' })
      .expect(302);

    expect(response.headers.location).toBe(`/verify-otp?email=${encodeURIComponent(email)}`);
    expect(sendOtpEmail).toHaveBeenCalled();
  });

  test('existing unverified customer registration redirects to verify OTP page', async () => {
    const email = 'existing@example.com';
    const existingUser = {
      id: 'user-id',
      name: 'Existing Customer',
      email,
      role: 'customer',
      isVerified: false,
      otpLastSentAt: null,
      save: jest.fn(),
    };

    User.findOne.mockResolvedValue(existingUser);
    sendOtpEmail.mockResolvedValue();

    const response = await request(app)
      .post('/register')
      .type('form')
      .send({ name: 'Existing Customer', email, password: 'secret123' })
      .expect(302);

    expect(response.headers.location).toBe(`/verify-otp?email=${encodeURIComponent(email)}`);
    expect(sendOtpEmail).toHaveBeenCalled();
  });

  test('GET /verify-otp fills readonly email input without disabling it', async () => {
    const email = 'Customer+Test@Example.com';
    const response = await request(app).get(`/verify-otp?email=${encodeURIComponent(email)}`).expect(200);

    expect(response.text).toContain('name="email"');
    expect(response.text).toContain('value="customer+test@example.com"');
    expect(response.text).toContain('readonly');
    expect(response.text).not.toContain('disabled');
  });

  test('POST /verify-otp receives form-urlencoded email and OTP', async () => {
    const email = 'customer@example.com';
    const user = {
      id: 'user-id',
      name: 'Customer',
      email,
      role: 'customer',
      isVerified: false,
      otpHash: await bcrypt.hash('123456', 10),
      otpExpiresAt: new Date(Date.now() + 60000),
      otpAttempts: 0,
      save: jest.fn(),
    };

    User.findOne.mockResolvedValue(user);

    const response = await request(app).post('/verify-otp').type('form').send({ email, otp: '123456' }).expect(302);

    expect(response.headers.location).toBe('/customer/dashboard');
    expect(user.isVerified).toBe(true);
    expect(user.save).toHaveBeenCalled();
  });

  test('incorrect OTP preserves the email on the verification page', async () => {
    const email = 'customer@example.com';
    const user = {
      email,
      isVerified: false,
      otpHash: await bcrypt.hash('123456', 10),
      otpExpiresAt: new Date(Date.now() + 60000),
      otpAttempts: 0,
      save: jest.fn(),
    };

    User.findOne.mockResolvedValue(user);

    const response = await request(app)
      .post('/verify-otp')
      .type('form')
      .send({ email, otp: '000000' })
      .expect(400);

    expect(response.text).toContain('Incorrect verification code');
    expect(response.text).toContain(`value="${email}"`);
  });
});
