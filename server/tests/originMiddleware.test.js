const verifyRequestOrigin = require('../src/middleware/originMiddleware');

function response() {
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

describe('cookie request origin validation', () => {
  test('rejects a browser request from an untrusted origin', () => {
    const res = response();
    const next = jest.fn();

    verifyRequestOrigin({ get: () => 'https://attacker.example' }, res, next);

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('INVALID_ORIGIN');
    expect(next).not.toHaveBeenCalled();
  });

  test('allows requests without an Origin header for non-browser clients', () => {
    const next = jest.fn();

    verifyRequestOrigin({ get: () => undefined }, response(), next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});
