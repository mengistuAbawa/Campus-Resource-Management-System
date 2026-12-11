const { hashPassword, verifyPassword } = require('../src/utils/passwordHash');

describe('password hashing', () => {
  test('uses the entire long password rather than bcrypt-truncating after 72 bytes', async () => {
    const first = `${'a'.repeat(80)}Password1!`;
    const second = `${'a'.repeat(80)}Password2!`;
    const passwordHash = await hashPassword(first);

    expect(await verifyPassword(first, passwordHash)).toBe(true);
    expect(await verifyPassword(second, passwordHash)).toBe(false);
  });
});
