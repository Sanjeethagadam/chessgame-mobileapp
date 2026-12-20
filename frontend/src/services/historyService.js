import { apiRequest } from './apiClient';

export async function getGameHistory(token) {
  const result = await apiRequest('/games/history', { token });
  const games = Array.isArray(result) ? result : result?.games;

  if (!Array.isArray(games)) {
    throw new Error('The server returned an invalid game history response.');
  }

  return games;
}

export async function getGameById(gameId, token) {
  const response = await apiRequest(`/games/${encodeURIComponent(gameId)}`, { token });
  if (!response?.game) {
    throw new Error('The server returned an invalid game result response.');
  }
  return response.game;
}

export async function saveComputerResult({ moves, playerColor }, token) {
  const response = await apiRequest('/games/computer-result', {
    method: 'POST',
    token,
    body: { moves, playerColor },
  });
  if (!response?.game?.id) {
    throw new Error('The server did not confirm that the game result was saved.');
  }
  return response.game;
}
