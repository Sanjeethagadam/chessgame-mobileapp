const authService = require('../services/authService');

async function register(req, res) {
  const result = await authService.register(req.body);
  return res.status(201).json({ success: true, ...result });
}

async function login(req, res) {
  const session = await authService.login(req.body);
  return res.status(200).json({ success: true, ...session });
}

async function getProfile(req, res) {
  const user = await authService.getProfile(req.userId);
  return res.status(200).json({ success: true, user });
}

async function logout(req, res) {
  const result = await authService.logout(req.userId);
  return res.status(200).json({ success: true, ...result });
}

module.exports = {
  getProfile,
  login,
  logout,
  register,
};
