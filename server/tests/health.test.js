process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');

describe('health endpoint', () => {
  test('returns an API health response without requiring a database connection', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  test('protects user management endpoints from unauthenticated requests', async () => {
    const response = await request(app).get('/api/v1/users');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTH_REQUIRED');
  });
});
