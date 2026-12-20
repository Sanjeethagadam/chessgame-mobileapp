const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Chess } = require('chess.js');
const { jwtSecret } = require('../config/env');
const Game = require('../models/Game');
const User = require('../models/User');

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const WAITING_ROOM_TTL_MS = 15 * 60 * 1000;
const ACTIVE_GAME_TTL_MS = 24 * 60 * 60 * 1000;
const RECONNECT_GRACE_MS = 2 * 60 * 1000;
const JOIN_ATTEMPT_WINDOW_MS = 30 * 1000;
const MAX_JOIN_ATTEMPTS = 10;

function socketError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function safeUser(user) {
  return {
    id: String(user._id || user.id),
    fullName: user.fullName,
    username: user.username,
  };
}

function playerFromUser(user, color) {
  return {
    ...safeUser(user),
    color,
    socketIds: new Set(),
    disconnectTimer: null,
  };
}

function roomFromDocument(document) {
  const chess = new Chess();
  for (const move of document.moves || []) {
    const restored = chess.move({
      from: move.from,
      to: move.to,
      ...(move.promotion ? { promotion: move.promotion } : {}),
    });
    if (!restored) throw new Error('Stored chess history is invalid.');
  }
  if (document.fen && chess.fen() !== document.fen) {
    throw new Error('Stored chess position does not match its move history.');
  }

  const room = {
    code: document.roomCode,
    gameId: String(document._id),
    chess,
    players: new Map(),
    roomState: document.roomState,
    status: document.status,
    result: document.result || null,
    winnerId: document.winner ? String(document.winner._id || document.winner) : null,
    endReason: document.endReason || null,
    createdAt: document.createdAt,
    completedAt: document.completedAt || null,
    expiresAt: document.expiresAt || null,
    timeControl: document.timeControl || '10+0',
    queue: Promise.resolve(),
  };

  if (document.whitePlayer) {
    const player = playerFromUser(document.whitePlayer, 'w');
    room.players.set(player.id, player);
  }
  if (document.blackPlayer) {
    const player = playerFromUser(document.blackPlayer, 'b');
    room.players.set(player.id, player);
  }
  return room;
}

function publicPlayers(room) {
  return [...room.players.values()].map((player) => ({
    id: player.id,
    fullName: player.fullName,
    username: player.username,
    color: player.color,
    connected: player.socketIds.size > 0,
  }));
}

function stateFor(room, userId) {
  const history = room.chess.history({ verbose: true });
  const player = userId ? room.players.get(String(userId)) : null;
  return {
    roomCode: room.code,
    gameId: room.gameId,
    fen: room.chess.fen(),
    history,
    lastMove: history.length ? history[history.length - 1] : null,
    turn: room.chess.turn(),
    inCheck: room.chess.isCheck(),
    status: room.status,
    roomState: room.roomState,
    result: room.result,
    winnerId: room.winnerId,
    endReason: room.endReason,
    createdAt: room.createdAt,
    completedAt: room.completedAt,
    expiresAt: room.expiresAt,
    timeControl: room.timeControl,
    moveCount: history.length,
    players: publicPlayers(room),
    playerColor: player ? player.color : null,
  };
}

function serializeMove(move) {
  return {
    from: move.from,
    to: move.to,
    color: move.color,
    piece: move.piece,
    san: move.san,
    flags: move.flags,
    ...(move.captured ? { captured: move.captured } : {}),
    ...(move.promotion ? { promotion: move.promotion } : {}),
  };
}

function gameOutcome(chess, room) {
  if (chess.isCheckmate()) {
    const winnerColor = chess.turn() === 'w' ? 'b' : 'w';
    const winner = [...room.players.values()].find((player) => player.color === winnerColor);
    return {
      result: winnerColor === 'w' ? 'WhiteWin' : 'BlackWin',
      winnerId: winner ? winner.id : null,
      endReason: 'checkmate',
    };
  }
  if (!chess.isDraw()) return null;

  let endReason = 'draw';
  if (chess.isStalemate()) endReason = 'draw';
  else if (chess.isThreefoldRepetition()) endReason = 'draw';
  else if (chess.isInsufficientMaterial()) endReason = 'draw';
  else if (chess.isDrawByFiftyMoves()) endReason = 'draw';
  return { result: 'Draw', winnerId: null, endReason };
}

function queueRoomOperation(room, operation) {
  const operationPromise = room.queue.then(operation);
  room.queue = operationPromise.catch(() => {});
  return operationPromise;
}

function createRoomCode() {
  return Array.from({ length: 6 }, () => (
    ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)]
  )).join('');
}

function createAckHandler(socket, eventName, action) {
  socket.on(eventName, (payload, acknowledge) => {
    const data = payload && typeof payload === 'object' && !Array.isArray(payload)
      ? payload
      : {};
    Promise.resolve()
      .then(() => action(data))
      .then((result) => {
        if (typeof acknowledge === 'function') acknowledge({ success: true, ...result });
      })
      .catch((error) => {
        if (!error.code) {
          console.error(`Socket action ${eventName} failed (${error.name || 'Error'}).`);
        }
        if (typeof acknowledge === 'function') {
          acknowledge({
            success: false,
            code: error.code || 'SERVER_ERROR',
            message: error.code ? error.message : 'The multiplayer request could not be completed.',
          });
        }
      });
  });
}

async function connectPlayer(socket, room, player) {
  if (player.disconnectTimer) {
    clearTimeout(player.disconnectTimer);
    player.disconnectTimer = null;
  }
  player.socketIds.add(socket.id);
  socket.data.roomCode = room.code;
  await socket.join(room.code);
  const state = stateFor(room, player.id);
  socket.to(room.code).emit('player:reconnected', stateFor(room));
  return state;
}

async function updateRoom(room, filter, update) {
  const result = await Game.updateOne(
    { _id: room.gameId, roomActive: true, status: 'Active', ...filter },
    update,
  );
  if (result.matchedCount !== 1) {
    throw socketError('ROOM_CLOSED', 'This room is no longer active.');
  }
}

async function closeRoom(room, { result, winnerId, endReason, expired = false }) {
  const completedAt = expired ? undefined : new Date();
  const fields = expired
    ? {
      status: 'Expired',
      roomState: 'Expired',
      roomActive: false,
      endReason,
      expiresAt: null,
    }
    : {
      status: 'Completed',
      roomState: 'Completed',
      roomActive: false,
      result,
      winner: winnerId || null,
      endReason,
      completedAt,
      expiresAt: null,
    };

  await updateRoom(room, {}, { $set: fields });
  room.status = expired ? 'Expired' : 'Completed';
  room.roomState = expired ? 'Expired' : 'Completed';
  room.roomActive = false;
  room.result = result || null;
  room.winnerId = winnerId || null;
  room.endReason = endReason;
  room.completedAt = completedAt || null;
  room.expiresAt = null;

  const state = stateFor(room);
  room.io.to(room.code).emit(expired ? 'room:expired' : 'game:state', state);
  return state;
}

async function expireRoom(room) {
  if (!room || room.status !== 'Active') return;
  return queueRoomOperation(room, async () => {
    if (room.status !== 'Active') return;
    await closeRoom(room, { endReason: 'expired', expired: true });
  });
}

async function restoreRooms(io, rooms) {
  await Game.init();
  const now = new Date();
  await Game.updateMany({
    roomActive: true,
    $or: [{ expiresAt: { $lte: now } }, { expiresAt: { $exists: false } }],
  }, {
    $set: {
      status: 'Expired',
      roomState: 'Expired',
      roomActive: false,
      endReason: 'expired',
      expiresAt: null,
    },
  });

  const documents = await Game.find({
    gameMode: 'Multiplayer',
    status: 'Active',
    roomActive: true,
  })
    .populate('whitePlayer', 'fullName username')
    .populate('blackPlayer', 'fullName username');

  for (const document of documents) {
    try {
      const room = roomFromDocument(document);
      room.io = io;
      rooms.set(room.code, room);
    } catch (error) {
      console.error(`Could not restore active game ${String(document._id)} (${error.name}).`);
      await Game.updateOne({ _id: document._id, roomActive: true }, {
        $set: {
          status: 'Expired',
          roomState: 'Expired',
          roomActive: false,
          endReason: 'expired',
          expiresAt: null,
        },
      });
    }
  }
}

async function createMultiplayer(io) {
  if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters for Socket.IO.');
  }

  const rooms = new Map();
  await restoreRooms(io, rooms);

  io.use(async (socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('A valid authentication token is required.'));
    }

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    } catch (error) {
      return next(new Error(error.name === 'TokenExpiredError'
        ? 'Authentication token has expired.'
        : 'Authentication token is invalid.'));
    }
    if (!payload || typeof payload.sub !== 'string' || !mongoose.isValidObjectId(payload.sub)) {
      return next(new Error('Authentication token is invalid.'));
    }

    try {
      const user = await User.findById(payload.sub)
        .select('_id fullName username')
        .lean();
      if (!user) return next(new Error('Authenticated account was not found.'));
      socket.data.user = safeUser(user);
      return next();
    } catch (error) {
      console.error(`Socket authentication lookup failed (${error.name || 'Error'}).`);
      return next(new Error('Authentication service is temporarily unavailable.'));
    }
  });

  io.on('connection', (socket) => {
    socket.data.joinAttempts = [];

    createAckHandler(socket, 'room:create', async (payload) => {
      if (socket.data.roomCode) {
        throw socketError('ALREADY_IN_ROOM', 'Leave your current room before creating another.');
      }
      const timeControls = ['5+0', '10+0', '15+10'];
      if (payload.timeControl !== undefined && !timeControls.includes(payload.timeControl)) {
        throw socketError('INVALID_TIME_CONTROL', 'Select a supported time control.');
      }
      const timeControl = payload.timeControl || '10+0';
      let document;
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const code = createRoomCode();
        if (rooms.has(code) || await Game.exists({ roomCode: code, roomActive: true })) continue;
        try {
          document = await Game.create({
            whitePlayer: socket.data.user.id,
            gameMode: 'Multiplayer',
            roomCode: code,
            roomActive: true,
            roomState: 'Waiting',
            status: 'Active',
            timeControl,
            fen: new Chess().fen(),
            moves: [],
            expiresAt: new Date(Date.now() + WAITING_ROOM_TTL_MS),
          });
          break;
        } catch (error) {
          if (error.code !== 11000) throw error;
        }
      }
      if (!document) {
        throw socketError('ROOM_CREATION_FAILED', 'Could not allocate a unique room code. Try again.');
      }
      if (!socket.connected) {
        await Game.updateOne({ _id: document._id, roomActive: true }, {
          $set: {
            status: 'Expired',
            roomState: 'Expired',
            roomActive: false,
            endReason: 'abandoned',
            expiresAt: null,
          },
        });
        throw socketError('SOCKET_DISCONNECTED', 'Reconnect before creating a room.');
      }

      const room = {
        io,
        code: document.roomCode,
        gameId: String(document._id),
        chess: new Chess(),
        players: new Map(),
        roomState: 'Waiting',
        status: 'Active',
        result: null,
        winnerId: null,
        endReason: null,
        createdAt: document.createdAt,
        completedAt: null,
        expiresAt: document.expiresAt,
        timeControl,
        queue: Promise.resolve(),
      };
      const creator = playerFromUser(socket.data.user, 'w');
      creator.socketIds.add(socket.id);
      room.players.set(creator.id, creator);
      rooms.set(room.code, room);
      socket.data.roomCode = room.code;
      try {
        await socket.join(room.code);
      } catch {
        await closeRoom(room, { endReason: 'abandoned', expired: true });
        rooms.delete(room.code);
        delete socket.data.roomCode;
        throw socketError('ROOM_CREATION_FAILED', 'Could not join the room. Try again.');
      }
      return { roomCode: room.code, state: stateFor(room, creator.id) };
    });

    createAckHandler(socket, 'room:join', async (payload) => {
      const attempts = socket.data.joinAttempts.filter(
        (timestamp) => Date.now() - timestamp < JOIN_ATTEMPT_WINDOW_MS,
      );
      if (attempts.length >= MAX_JOIN_ATTEMPTS) {
        throw socketError('RATE_LIMITED', 'Too many room-code attempts. Wait and try again.');
      }
      attempts.push(Date.now());
      socket.data.joinAttempts = attempts;

      const code = typeof payload.roomCode === 'string' ? payload.roomCode.trim().toUpperCase() : '';
      if (!ROOM_CODE_PATTERN.test(code)) {
        throw socketError('INVALID_ROOM_CODE', 'Room codes must contain six valid characters.');
      }
      if (socket.data.roomCode && socket.data.roomCode !== code) {
        throw socketError('ALREADY_IN_ROOM', 'Leave your current room before joining another.');
      }

      const room = rooms.get(code);
      if (!room) {
        throw socketError('ROOM_NOT_FOUND', 'Room does not exist or has expired.');
      }
      return queueRoomOperation(room, async () => {
        if (room.expiresAt && room.expiresAt.getTime() <= Date.now()) {
          await closeRoom(room, { endReason: 'expired', expired: true });
          throw socketError('ROOM_EXPIRED', 'This room has expired.');
        }

        const existingPlayer = room.players.get(socket.data.user.id);
        if (existingPlayer) {
          const state = await connectPlayer(socket, room, existingPlayer);
          return { roomCode: room.code, state, reconnected: true };
        }
        if (room.roomState !== 'Waiting' || room.players.size >= 2) {
          throw socketError('ROOM_FULL', 'This room is no longer waiting for a player.');
        }
        const creator = [...room.players.values()].find((player) => player.color === 'w');
        if (!creator || creator.socketIds.size === 0) {
          throw socketError('HOST_DISCONNECTED', 'The room creator must reconnect before the game can start.');
        }
        const joiner = playerFromUser(socket.data.user, 'b');
        const expiresAt = new Date(Date.now() + ACTIVE_GAME_TTL_MS);
        if (!socket.connected) {
          throw socketError('SOCKET_DISCONNECTED', 'Reconnect before joining the room.');
        }
        await socket.join(room.code);
        if (!socket.connected) {
          await socket.leave(room.code);
          throw socketError('SOCKET_DISCONNECTED', 'Reconnect before joining the room.');
        }
        try {
          await updateRoom(room, { roomState: 'Waiting' }, {
            $set: {
              blackPlayer: socket.data.user.id,
              roomState: 'Playing',
              expiresAt,
            },
          });
        } catch (error) {
          await socket.leave(room.code);
          throw error;
        }
        if (!socket.connected) {
          try {
            await updateRoom(room, { roomState: 'Playing' }, {
              $set: {
                blackPlayer: null,
                roomState: 'Waiting',
                expiresAt: room.expiresAt,
              },
            });
          } finally {
            await socket.leave(room.code);
          }
          throw socketError('SOCKET_DISCONNECTED', 'Reconnect before joining the room.');
        }
        room.players.set(joiner.id, joiner);
        room.roomState = 'Playing';
        room.expiresAt = expiresAt;
        joiner.socketIds.add(socket.id);
        socket.data.roomCode = room.code;
        const state = stateFor(room, joiner.id);
        io.to(room.code).emit('room:started', stateFor(room));
        return { roomCode: room.code, state, reconnected: false };
      });
    });

    createAckHandler(socket, 'room:resume', async (payload) => {
      const code = typeof payload.roomCode === 'string' ? payload.roomCode.trim().toUpperCase() : '';
      if (!ROOM_CODE_PATTERN.test(code)) {
        throw socketError('INVALID_ROOM_CODE', 'Room codes must contain six valid characters.');
      }
      if (socket.data.roomCode && socket.data.roomCode !== code) {
        throw socketError('ALREADY_IN_ROOM', 'Leave your current room before reconnecting.');
      }

      let room = rooms.get(code);
      if (!room) {
        const document = await Game.findOne({
          roomCode: code,
          $or: [{ whitePlayer: socket.data.user.id }, { blackPlayer: socket.data.user.id }],
        })
          .sort({ createdAt: -1 })
          .populate('whitePlayer', 'fullName username')
          .populate('blackPlayer', 'fullName username');
        if (!document) throw socketError('ROOM_NOT_FOUND', 'Room was not found for this account.');
        room = roomFromDocument(document);
        room.io = io;
        rooms.set(room.code, room);
      }

      return queueRoomOperation(room, async () => {
        const player = room.players.get(socket.data.user.id);
        if (!player) throw socketError('NOT_A_PLAYER', 'This account is not a player in that room.');
        if (room.expiresAt && room.expiresAt.getTime() <= Date.now() && room.status === 'Active') {
          await closeRoom(room, { endReason: 'expired', expired: true });
          throw socketError('ROOM_EXPIRED', 'This room has expired.');
        }
        const state = await connectPlayer(socket, room, player);
        return { roomCode: room.code, state, reconnected: true };
      });
    });

    createAckHandler(socket, 'game:move', async (payload) => {
      const room = rooms.get(socket.data.roomCode);
      if (!room) throw socketError('ROOM_NOT_FOUND', 'Join an active room before moving.');
      return queueRoomOperation(room, async () => {
        const player = room.players.get(socket.data.user.id);
        if (!player || !player.socketIds.has(socket.id)) {
          throw socketError('NOT_A_PLAYER', 'This account is not connected as a player in the room.');
        }
        if (room.roomState !== 'Playing' || room.status !== 'Active') {
          throw socketError('GAME_NOT_ACTIVE', 'The game is not currently accepting moves.');
        }
        if (player.color !== room.chess.turn()) {
          throw socketError('NOT_YOUR_TURN', 'It is not your turn to move.');
        }
        if (
          typeof payload.from !== 'string'
          || typeof payload.to !== 'string'
          || !/^[a-h][1-8]$/.test(payload.from)
          || !/^[a-h][1-8]$/.test(payload.to)
        ) {
          throw socketError('INVALID_MOVE', 'Move coordinates are invalid.');
        }
        if (payload.promotion !== undefined && !['q', 'r', 'b', 'n'].includes(payload.promotion)) {
          throw socketError('INVALID_MOVE', 'Promotion piece is invalid.');
        }

        let move;
        try {
          move = room.chess.move({
            from: payload.from,
            to: payload.to,
            ...(payload.promotion ? { promotion: payload.promotion } : {}),
          });
        } catch {
          throw socketError('ILLEGAL_MOVE', 'That move is not legal.');
        }
        if (!move) throw socketError('ILLEGAL_MOVE', 'That move is not legal.');
        const savedMove = serializeMove(move);
        const outcome = gameOutcome(room.chess, room);
        const expiresAt = new Date(Date.now() + ACTIVE_GAME_TTL_MS);
        const updates = {
          $push: { moves: savedMove },
          $set: {
            fen: room.chess.fen(),
            expiresAt,
            ...(outcome ? {
              status: 'Completed',
              roomState: 'Completed',
              roomActive: false,
              result: outcome.result,
              winner: outcome.winnerId,
              endReason: outcome.endReason,
              completedAt: new Date(),
              expiresAt: null,
            } : {}),
          },
        };

        try {
          await updateRoom(room, { roomState: 'Playing' }, updates);
        } catch (error) {
          room.chess.undo();
          throw error;
        }
        room.expiresAt = outcome ? null : expiresAt;
        if (outcome) {
          room.status = 'Completed';
          room.roomState = 'Completed';
          room.result = outcome.result;
          room.winnerId = outcome.winnerId;
          room.endReason = outcome.endReason;
          room.completedAt = new Date();
        }
        const state = stateFor(room);
        io.to(room.code).emit('game:state', state);
        return { state };
      });
    });

    createAckHandler(socket, 'game:resign', async () => {
      const room = rooms.get(socket.data.roomCode);
      if (!room) throw socketError('ROOM_NOT_FOUND', 'Join an active room before resigning.');
      return queueRoomOperation(room, async () => {
        const player = room.players.get(socket.data.user.id);
        if (!player || !player.socketIds.has(socket.id)) {
          throw socketError('NOT_A_PLAYER', 'This account is not connected as a player in the room.');
        }
        if (room.roomState !== 'Playing' || room.status !== 'Active') {
          throw socketError('GAME_NOT_ACTIVE', 'The game is not currently active.');
        }
        const opponent = [...room.players.values()].find((candidate) => candidate.id !== player.id);
        const state = await closeRoom(room, {
          result: player.color === 'w' ? 'BlackWin' : 'WhiteWin',
          winnerId: opponent ? opponent.id : null,
          endReason: 'resignation',
        });
        return { state };
      });
    });

    createAckHandler(socket, 'room:leave', async () => {
      const room = rooms.get(socket.data.roomCode);
      if (!room) return {};
      await queueRoomOperation(room, async () => {
        const player = room.players.get(socket.data.user.id);
        if (player && room.status === 'Active') {
          if (room.roomState === 'Playing') {
            const opponent = [...room.players.values()].find((candidate) => candidate.id !== player.id);
            await closeRoom(room, {
              result: player.color === 'w' ? 'BlackWin' : 'WhiteWin',
              winnerId: opponent ? opponent.id : null,
              endReason: 'resignation',
            });
          } else {
            await closeRoom(room, { endReason: 'abandoned', expired: true });
          }
        }
        if (player) {
          player.socketIds.delete(socket.id);
          if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
        }
        await socket.leave(room.code);
        delete socket.data.roomCode;
        if ([...room.players.values()].every((candidate) => candidate.socketIds.size === 0)) {
          rooms.delete(room.code);
        }
      });
      return {};
    });

    socket.on('disconnect', () => {
      const room = rooms.get(socket.data.roomCode);
      if (!room) return;
      const player = room.players.get(socket.data.user.id);
      if (!player) return;
      player.socketIds.delete(socket.id);
      if (player.socketIds.size > 0) return;

      io.to(room.code).emit('player:disconnected', {
        userId: player.id,
        color: player.color,
        gracePeriodMs: RECONNECT_GRACE_MS,
      });
      if (room.status !== 'Active') {
        if ([...room.players.values()].every((candidate) => candidate.socketIds.size === 0)) {
          rooms.delete(room.code);
        }
        return;
      }

      player.disconnectTimer = setTimeout(() => {
        queueRoomOperation(room, async () => {
          if (player.socketIds.size > 0 || room.status !== 'Active') return;
          if (room.roomState === 'Waiting') {
            await closeRoom(room, { endReason: 'abandoned', expired: true });
            rooms.delete(room.code);
            return;
          }
          const opponent = [...room.players.values()].find((candidate) => candidate.id !== player.id);
          if (!opponent || opponent.socketIds.size === 0) {
            await closeRoom(room, { result: 'Draw', winnerId: null, endReason: 'disconnect' });
          } else {
            await closeRoom(room, {
              result: player.color === 'w' ? 'BlackWin' : 'WhiteWin',
              winnerId: opponent.id,
              endReason: 'disconnect',
            });
          }
        }).catch((error) => {
          console.error(`Disconnect handling failed for game ${room.gameId} (${error.name}).`);
        });
      }, RECONNECT_GRACE_MS);
      player.disconnectTimer.unref();
    });
  });

  const expiryTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.status === 'Active' && room.expiresAt && room.expiresAt.getTime() <= now) {
        expireRoom(room).catch((error) => {
          console.error(`Room expiry failed for game ${room.gameId} (${error.name}).`);
        });
      }
    }
  }, 30 * 1000);
  expiryTimer.unref();

  return {
    close() {
      clearInterval(expiryTimer);
      for (const room of rooms.values()) {
        for (const player of room.players.values()) {
          if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
        }
      }
      rooms.clear();
    },
  };
}

module.exports = createMultiplayer;
