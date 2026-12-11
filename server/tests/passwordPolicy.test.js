const { isStrongPassword } = require('../src/utils/passwordPolicy');

describe('password policy', () => {
  test('accepts a long password with all required character groups', () => {
    expect(isStrongPassword('CampusSecure123!')).toBe(true);
  });

  test.each([
    'Short1!',
    'lowercaseonly123!',
    'UPPERCASEONLY123!',
    'NoDigitsInThis!',
    'NoSymbolInThis123',
    `${'A'.repeat(128)}a1!`,
  ])('rejects a password that violates strength or length rules', (password) => {
    expect(isStrongPassword(password)).toBe(false);
  });
});
