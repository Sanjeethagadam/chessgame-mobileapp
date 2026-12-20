const HttpError = require('../utils/HttpError');

function notFoundHandler(req, res, next) {
  next(new HttpError(404, `Route ${req.method} ${req.originalUrl} was not found.`));
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let statusCode = Number(error.statusCode || error.status) || 500;
  let message = error.message || 'Internal server error.';

  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body contains invalid JSON.';
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large.';
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A record with the supplied unique value already exists.';
  } else if (error.name === 'ValidationError' || error.name === 'CastError') {
    statusCode = 400;
    message = 'Request data is invalid.';
  } else if (
    error.name === 'MongooseServerSelectionError'
    || error.name === 'MongoNetworkError'
    || error.name === 'MongoNetworkTimeoutError'
  ) {
    statusCode = 503;
    message = 'MongoDB is temporarily unavailable.';
  }

  if (statusCode < 400 || statusCode > 599) statusCode = 500;
  if (statusCode >= 500 && statusCode !== 503) {
    console.error(`Unhandled API error (${error.name || 'Error'}).`);
    message = 'Internal server error.';
  }

  const response = {
    success: false,
    message,
  };
  if (error.code && typeof error.code === 'string') response.code = error.code;
  if (error.details && typeof error.details === 'object') response.details = error.details;
  res.status(statusCode).json(response);
}

module.exports = { errorHandler, notFoundHandler };
