const jwt = require('jsonwebtoken');
const { jwtExpiresIn, jwtSecret } = require('../config/env');
const HttpError = require('./HttpError');

function generateToken(userId) {
  if (typeof userId !== 'string' && typeof userId !== 'number') {
    throw new HttpError(400, 'A valid user ID is required to create a token.');
  }
  if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new HttpError(503, 'JWT_SECRET must be configured with at least 32 characters.');
  }

  return jwt.sign(
    { sub: String(userId) },
    jwtSecret,
    { algorithm: 'HS256', expiresIn: jwtExpiresIn },
  );
}

module.exports = generateToken;
