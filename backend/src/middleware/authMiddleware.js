const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');

async function authMiddleware(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);

  if (!match) {
    return next(new HttpError(401, 'A valid Bearer token is required.'));
  }
  if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    return next(new HttpError(503, 'JWT_SECRET must be configured with at least 32 characters.'));
  }

  let payload;
  try {
    payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return next(new HttpError(401, 'Bearer token has expired.'));
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new HttpError(401, 'Bearer token is invalid.'));
    }
    return next(error);
  }

  const userId = payload && typeof payload === 'object' ? payload.sub : null;
  if (typeof userId !== 'string' && typeof userId !== 'number') {
    return next(new HttpError(401, 'Bearer token does not contain a user ID.'));
  }

  req.userId = String(userId);
  try {
    const user = await User.findById(req.userId).select('_id').lean();
    if (!user) {
      return next(new HttpError(401, 'Authenticated account was not found.'));
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authMiddleware;
