const mongoose = require('mongoose');
const { Chess } = require('chess.js');
const { requireDatabaseConnection } = require('../config/db');
const Game = require('../models/Game');
const HttpError = require('../utils/HttpError');

function toHistoryItem(game, userId) {
  const whitePlayer = game.whitePlayer;
  const blackPlayer = game.blackPlayer;
  const whitePlayerId = whitePlayer && typeof whitePlayer === 'object'
    ? whitePlayer._id
    : whitePlayer;
  const isWhitePlayer = String(whitePlayerId) === String(userId);
  const opponent = isWhitePlayer ? blackPlayer : whitePlayer;
  const playerColor = game.gameMode === 'Computer'
    ? game.computerColor === 'w' ? 'b' : 'w'
    : isWhitePlayer ? 'w' : 'b';
  const playerResult = game.result === 'Draw'
    ? 'Draw'
    : (game.result === 'WhiteWin') === (playerColor === 'w') ? 'Win' : 'Loss';

  return {
    id: String(game._id),
    opponentName: game.gameMode === 'Computer'
      ? 'Computer'
      : opponent ? opponent.fullName || opponent.name || null : null,
    gameMode: game.gameMode,
    mode: game.gameMode.toLowerCase(),
    result: game.result,
    playerResult,
    playerColor,
    timeControl: game.timeControl || null,
    status: game.status,
    moves: game.moves,
    playedAt: game.createdAt,
    completedAt: game.completedAt,
  };
}

async function saveComputerResult(userId, body = {}) {
  requireDatabaseConnection();
  if (!mongoose.isValidObjectId(userId)) {
    throw new HttpError(401, 'Authenticated user ID is invalid.');
  }
  if (!Array.isArray(body.moves) || body.moves.length === 0 || body.moves.length > 600) {
    throw new HttpError(400, 'A completed game must include between 1 and 600 moves.');
  }
  if (!['w', 'b'].includes(body.playerColor)) {
    throw new HttpError(400, 'Player color must be w or b.');
  }

  const game = new Chess();
  const moves = [];
  try {
    for (const candidate of body.moves) {
      if (
        !candidate
        || typeof candidate.from !== 'string'
        || typeof candidate.to !== 'string'
        || (candidate.promotion !== undefined && !['q', 'r', 'b', 'n'].includes(candidate.promotion))
      ) {
        throw new Error('Move data is invalid.');
      }
      const move = game.move({
        from: candidate.from,
        to: candidate.to,
        ...(candidate.promotion ? { promotion: candidate.promotion } : {}),
      });
      moves.push(move);
    }
  } catch {
    throw new HttpError(400, 'The submitted move history contains an illegal move.');
  }

  if (!game.isGameOver()) {
    throw new HttpError(400, 'Only completed computer games can be saved.');
  }

  const result = game.isDraw()
    ? 'Draw'
    : game.turn() === 'w' ? 'BlackWin' : 'WhiteWin';
  const computerColor = body.playerColor === 'w' ? 'b' : 'w';
  const winnerColor = result === 'WhiteWin' ? 'w' : result === 'BlackWin' ? 'b' : null;
  const record = await Game.create({
    whitePlayer: body.playerColor === 'w' ? userId : null,
    blackPlayer: body.playerColor === 'b' ? userId : null,
    gameMode: 'Computer',
    computerColor,
    moves: moves.map((move) => ({
      from: move.from,
      to: move.to,
      color: move.color,
      piece: move.piece,
      san: move.san,
      flags: move.flags,
      ...(move.captured ? { captured: move.captured } : {}),
      ...(move.promotion ? { promotion: move.promotion } : {}),
    })),
    status: 'Completed',
    result,
    endReason: game.isCheckmate() ? 'checkmate' : 'draw',
    winner: winnerColor === body.playerColor ? userId : null,
    completedAt: new Date(),
    fen: game.fen(),
  });

  return toHistoryItem(record.toObject(), userId);
}

async function getHistory(userId, query = {}) {
  requireDatabaseConnection();
  if (!mongoose.isValidObjectId(userId)) {
    throw new HttpError(401, 'Authenticated user ID is invalid.');
  }

  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  if (!Number.isInteger(page) || page < 1) {
    throw new HttpError(400, 'Page must be a positive integer.');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new HttpError(400, 'Limit must be an integer between 1 and 100.');
  }

  const filter = {
    status: 'Completed',
    $or: [{ whitePlayer: userId }, { blackPlayer: userId }],
  };
  const [games, total] = await Promise.all([
    Game.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('whitePlayer', 'fullName username')
      .populate('blackPlayer', 'fullName username')
      .lean(),
    Game.countDocuments(filter),
  ]);

  return {
    games: games.map((game) => toHistoryItem(game, userId)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getGameById(gameId, userId) {
  requireDatabaseConnection();
  if (!mongoose.isValidObjectId(gameId)) {
    throw new HttpError(400, 'Game ID is invalid.');
  }
  if (!mongoose.isValidObjectId(userId)) {
    throw new HttpError(401, 'Authenticated user ID is invalid.');
  }

  const game = await Game.findOne({
    _id: gameId,
    $or: [{ whitePlayer: userId }, { blackPlayer: userId }],
  })
    .populate('whitePlayer', 'fullName username')
    .populate('blackPlayer', 'fullName username')
    .populate('winner', 'fullName username')
    .lean();

  if (!game) throw new HttpError(404, 'Game was not found.');
  return {
    ...toHistoryItem(game, userId),
    whitePlayer: game.whitePlayer,
    blackPlayer: game.blackPlayer,
    winner: game.winner,
  };
}

module.exports = { getGameById, getHistory, saveComputerResult };
