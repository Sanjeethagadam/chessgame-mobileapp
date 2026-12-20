const bcrypt = require('bcryptjs');
const { requireDatabaseConnection } = require('../config/db');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const HttpError = require('../utils/HttpError');

function serializeUser(user) {
  const fullName = user.fullName;
  return {
    id: String(user._id),
    fullName,
    name: fullName,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function createSession(user) {
  return {
    token: generateToken(String(user._id)),
    user: serializeUser(user),
  };
}

async function findAvailableUsername(email) {
  const localPart = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 24);
  const base = localPart.length >= 3 ? localPart : `player_${localPart}`;
  let username = base.slice(0, 30);
  let suffix = 1;

  while (await User.exists({ username })) {
    const suffixText = `_${suffix}`;
    username = `${base.slice(0, 30 - suffixText.length)}${suffixText}`;
    suffix += 1;
    if (suffix > 10000) {
      throw new HttpError(503, 'Could not generate an available username. Please provide one.');
    }
  }
  return username;
}

function duplicateUserError(error) {
  if (error.keyPattern?.email || error.keyValue?.email) {
    return new HttpError(409, 'An account with this email already exists.', 'EMAIL_ALREADY_REGISTERED');
  }
  if (error.keyPattern?.username || error.keyValue?.username) {
    return new HttpError(409, 'This username is already taken.', 'USERNAME_ALREADY_TAKEN');
  }
  return new HttpError(409, 'An account with this email or username already exists.', 'ACCOUNT_ALREADY_EXISTS');
}

async function register({ fullName, username, email, password }) {
  requireDatabaseConnection();

  if (await User.exists({ email })) {
    throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_ALREADY_REGISTERED');
  }
  const resolvedUsername = username || await findAvailableUsername(email);
  if (username && await User.exists({ username: resolvedUsername })) {
    throw new HttpError(409, 'This username is already taken.', 'USERNAME_ALREADY_TAKEN');
  }

  const hashedPassword = await hashPassword(password);
  const user = new User({
    fullName,
    username: resolvedUsername,
    email,
    password: hashedPassword,
  });

  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) throw duplicateUserError(error);
    throw error;
  }
  return createSession(user);
}

async function login({ email, password }) {
  requireDatabaseConnection();

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await verifyPassword(password, user.password))) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  return createSession(user);
}

async function getProfile(userId) {
  requireDatabaseConnection();
  const user = await User.findById(userId);
  if (!user) throw new HttpError(404, 'User account was not found.');
  return serializeUser(user);
}

async function logout() {
  return {
    message: 'Clear the stored access token on the client. This stateless token remains valid until it expires.',
  };
}

async function hashPassword(password) {
  if (
    typeof password !== 'string'
    || password.length < 8
    || Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new HttpError(400, 'Password must be at least 8 characters and at most 72 UTF-8 bytes.');
  }
  return bcrypt.hash(password, 12);
}

async function verifyPassword(password, hashedPassword) {
  if (
    typeof password !== 'string'
    || Buffer.byteLength(password, 'utf8') > 72
    || typeof hashedPassword !== 'string'
  ) {
    return false;
  }
  return bcrypt.compare(password, hashedPassword);
}

module.exports = {
  getProfile,
  hashPassword,
  login,
  logout,
  register,
  verifyPassword,
};
