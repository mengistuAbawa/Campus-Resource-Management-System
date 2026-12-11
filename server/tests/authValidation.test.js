process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');

describe('registration request validation', () => {
  test('rejects weak passwords and mismatched confirmation without database access', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test User',
      email: 'test@example.test',
      password: 'weak',
      confirmPassword: 'different',
      role: 'super_admin',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });

  test('rejects cross-origin cookie refresh requests', async () => {
    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://attacker.example');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('INVALID_ORIGIN');
  });

  test('returns validation errors for an empty registration body', async () => {
    const response = await request(app).post('/api/v1/auth/register');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
