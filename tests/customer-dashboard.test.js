const bcrypt = require('bcryptjs');
const request = require('supertest');

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
}));

jest.mock('../src/services/email.service', () => ({
  sendOtpEmail: jest.fn(),
}));

const app = require('../src/app');
const User = require('../src/models/User');

function makeUser(role, overrides = {}) {
  return {
    id: `${role}-id`,
    _id: `${role}-id`,
    name: `${role} User`,
    email: `${role}@example.com`,
    password: overrides.password || '$2a$10$placeholder',
    role,
    isVerified: true,
    ...overrides,
  };
}

async function loginAs(role) {
  const password = await bcrypt.hash('secret123', 10);
  const user = makeUser(role, { password });
  const agent = request.agent(app);

  User.findOne.mockResolvedValue(user);
  User.findById.mockResolvedValue(user);

  await agent.post('/login').type('form').send({ email: user.email, password: 'secret123' }).expect(302);

  return { agent, user };
}

describe('customer dashboard and OTP session flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('successful website OTP verification creates a Passport session and redirects to customer dashboard', async () => {
    const user = makeUser('customer', {
      isVerified: false,
      otpHash: await bcrypt.hash('123456', 10),
      otpExpiresAt: new Date(Date.now() + 60000),
      otpAttempts: 0,
      save: jest.fn(),
    });
    const agent = request.agent(app);

    User.findOne.mockResolvedValue(user);
    User.findById.mockResolvedValue(user);

    const response = await agent
      .post('/verify-otp')
      .type('form')
      .send({ email: user.email, otp: '123456' })
      .expect(302);

    expect(response.headers.location).toBe('/customer/dashboard');
    expect(user.isVerified).toBe(true);

    const dashboard = await agent.get('/customer/dashboard').expect(200);
    expect(dashboard.text).toContain(`Welcome, ${user.name}`);
  });

  test('unverified users cannot access the customer dashboard', async () => {
    await request(app).get('/customer/dashboard').expect(302).expect('Location', '/login');
  });

  test.each(['owner', 'manager', 'waiter', 'kitchen'])('%s cannot access the customer dashboard', async (role) => {
    const { agent } = await loginAs(role);

    await agent.get('/customer/dashboard').expect(403);
  });

  test('customers opening /dashboard are redirected away from administrative information', async () => {
    const { agent } = await loginAs('customer');

    const response = await agent.get('/dashboard').expect(302);

    expect(response.headers.location).toBe('/customer/dashboard');

    const dashboard = await agent.get('/customer/dashboard').expect(200);
    expect(dashboard.text).toContain('Customer dashboard');
    expect(dashboard.text).not.toContain('Total sales');
    expect(dashboard.text).not.toContain('Staff');
    expect(dashboard.text).not.toContain('Categories');
  });
});
