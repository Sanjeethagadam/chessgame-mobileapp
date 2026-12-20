const gameService = require('../services/gameService');

async function getHistory(req, res) {
  const result = await gameService.getHistory(req.userId, req.query);
  return res.status(200).json({ success: true, ...result });
}

async function getGameById(req, res) {
  const game = await gameService.getGameById(req.params.id, req.userId);
  return res.status(200).json({ success: true, game });
}

async function saveComputerResult(req, res) {
  const game = await gameService.saveComputerResult(req.userId, req.body);
  return res.status(201).json({ success: true, game });
}

module.exports = { getGameById, getHistory, saveComputerResult };
