const requireRoles = require('../src/middleware/roleMiddleware');

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe('role authorization middleware', () => {
  test('rejects a role that is not allowed', () => {
    const req = { user: { role: 'student' } };
    const res = createResponse();
    const next = jest.fn();

    requireRoles('super_admin', 'campus_admin')(req, res, next);

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(next).not.toHaveBeenCalled();
  });

  test('continues for an allowed role', () => {
    const next = jest.fn();

    requireRoles('super_admin')({ user: { role: 'super_admin' } }, createResponse(), next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  test('rejects requests without an authenticated user', () => {
    const res = createResponse();
    const next = jest.fn();

    requireRoles('super_admin')({}, res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });
});
