const HttpError = require('../utils/HttpError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getBody(req) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }
  return req.body;
}

function validateRegistration(req, res, next) {
  try {
    const body = getBody(req);
    const fullName = typeof body.fullName === 'string' ? body.fullName : body.name;
    const legacyPayload = typeof body.name === 'string' && typeof body.fullName !== 'string';
    if (typeof fullName !== 'string' || !fullName.trim()) {
      throw new HttpError(400, 'Full name is required.');
    }
    if (fullName.trim().length > 80) {
      throw new HttpError(400, 'Full name must not exceed 80 characters.');
    }
    if (typeof body.username !== 'string' && !legacyPayload) {
      throw new HttpError(400, 'Username is required.');
    }
    if (typeof body.username === 'string') {
      const username = body.username.trim();
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
        throw new HttpError(400, 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.');
      }
    }
    if (typeof body.email !== 'string' || !EMAIL_PATTERN.test(body.email.trim())) {
      throw new HttpError(400, 'A valid email address is required.');
    }
    if (typeof body.password !== 'string' || body.password.length < 8) {
      throw new HttpError(400, 'Password must be at least 8 characters long.');
    }
    if (Buffer.byteLength(body.password, 'utf8') > 72) {
      throw new HttpError(400, 'Password must not exceed 72 UTF-8 bytes.');
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/.test(body.password)) {
      throw new HttpError(400, 'Password must include uppercase and lowercase letters, a number, and a symbol.');
    }

    req.body.fullName = fullName.trim();
    req.body.username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : undefined;
    req.body.email = body.email.trim().toLowerCase();
    return next();
  } catch (error) {
    return next(error);
  }
}

function validateLogin(req, res, next) {
  try {
    const body = getBody(req);
    if (typeof body.email !== 'string' || !EMAIL_PATTERN.test(body.email.trim())) {
      throw new HttpError(400, 'A valid email address is required.');
    }
    if (typeof body.password !== 'string' || !body.password) {
      throw new HttpError(400, 'Password is required.');
    }
    if (Buffer.byteLength(body.password, 'utf8') > 72) {
      throw new HttpError(400, 'Password must not exceed 72 UTF-8 bytes.');
    }

    req.body.email = body.email.trim().toLowerCase();
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  validateLogin,
  validateRegistration,
};
