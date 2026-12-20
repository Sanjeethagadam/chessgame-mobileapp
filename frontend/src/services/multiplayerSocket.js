import { io } from 'socket.io-client';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');

let socket = null;
let socketToken = null;
let activeRoomCode = null;
let cachedRoomState = null;

function getSocketUrl() {
  if (!API_BASE_URL) {
    throw new Error('Backend is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }
  return API_BASE_URL.replace(/\/api$/i, '');
}

export function getSocketConfigurationError() {
  return API_BASE_URL
    ? ''
    : 'Backend is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.';
}

export function getMultiplayerSocket(token) {
  if (!token) throw new Error('Sign in before starting an online game.');
  if (socket && socketToken !== token) {
    socket.disconnect();
    socket = null;
    activeRoomCode = null;
    cachedRoomState = null;
  }
  if (!socket) {
    socketToken = token;
    socket = io(getSocketUrl(), {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });
  }
  return socket;
}

function request(eventName, payload, token) {
  const client = getMultiplayerSocket(token);
  return new Promise((resolve, reject) => {
    client.timeout(15000).emit(eventName, payload, (timeoutError, response) => {
      if (timeoutError) {
        reject(new Error('The server did not respond. Check your connection and try again.'));
        return;
      }
      if (!response?.success) {
        reject(new Error(response?.message || 'The multiplayer request failed.'));
        return;
      }
      if (response.state) updateCachedRoomState(response.state);
      resolve(response);
    });
  });
}

export function createRoom(details, token) {
  return request('room:create', details, token);
}

export function joinRoom(roomCode, token) {
  return request('room:join', { roomCode }, token);
}

export function resumeRoom(roomCode, token) {
  return request('room:resume', { roomCode }, token);
}

export function sendGameMove(move, token) {
  return request('game:move', move, token);
}

export function resignGame(token) {
  return request('game:resign', {}, token);
}

export async function leaveRoom(token) {
  if (!socket || !token || socketToken !== token || !socket.connected) {
    disconnectMultiplayerSocket();
    return;
  }
  const activeSocket = socket;
  try {
    await request('room:leave', {}, token);
  } finally {
    if (socket === activeSocket) disconnectMultiplayerSocket();
  }
}

export function getCachedRoomState(roomCode) {
  return activeRoomCode === roomCode ? cachedRoomState : null;
}

export function updateCachedRoomState(state) {
  if (!state?.roomCode) return;
  activeRoomCode = state.roomCode;
  cachedRoomState = state;
}

export function clearRoomCache() {
  activeRoomCode = null;
  cachedRoomState = null;
}

export function disconnectMultiplayerSocket() {
  if (socket) socket.disconnect();
  socket = null;
  socketToken = null;
  clearRoomCache();
}
