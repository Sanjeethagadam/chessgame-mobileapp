class HttpError extends Error {
  constructor(statusCode, message, code, details) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    if (code) this.code = code;
    if (details) this.details = details;
  }
}

module.exports = HttpError;
