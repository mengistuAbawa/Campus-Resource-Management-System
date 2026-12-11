const { createHash } = require('node:crypto');
const bcrypt = require('bcryptjs');

function prehash(password) {
  return createHash('sha256').update(password, 'utf8').digest('base64');
}

function hashPassword(password) {
  return bcrypt.hash(prehash(password), 12);
}

function verifyPassword(password, passwordHash) {
  return bcrypt.compare(prehash(password), passwordHash);
}

module.exports = { hashPassword, verifyPassword };
