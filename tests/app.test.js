const request = require('supertest');
const app = require('../src/app');
const { calculateTax } = require('../src/utils/calculateTax');

describe('basic app behavior', () => {
  test('health endpoint works', async () => {
    const response = await request(app).get('/health').expect(200);

    expect(response.body.status).toBe('ok');
  });

  test('tax is calculated from TAX_RATE', () => {
    expect(calculateTax(100, 0.05)).toBe(5);
  });
});
