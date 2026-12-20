import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  clearRoomCache,
  getCachedRoomState,
  getMultiplayerSocket,
  getSocketConfigurationError,
  leaveRoom as leaveRoomRequest,
  resignGame,
  resumeRoom,
  sendGameMove,
  updateCachedRoomState,
} from '../services/multiplayerSocket';

function resultFromSnapshot(snapshot) {
  if (!snapshot) return null;
  if (snapshot.status === 'Expired') {
    return { type: 'draw', title: 'Room expired', description: 'This room is no longer active.' };
  }
  if (snapshot.status !== 'Completed') return null;

  const reason = {
    checkmate: 'by checkmate',
    resignation: 'by resignation',
    disconnect: 'after a disconnection',
    draw: 'by the rules',
  }[snapshot.endReason] || 'the game is complete';
  if (snapshot.result === 'Draw') {
    return { type: 'draw', title: 'Draw', description: reason };
  }
  const winner = snapshot.result === 'WhiteWin' ? 'White' : 'Black';
  return { type: 'win', title: `${winner} wins`, description: reason };
}

export default function useOnlineChessGame({ enabled, roomCode, token, userId }) {
  const chessRef = useRef(new Chess(getCachedRoomState(roomCode)?.fen));
  const [snapshot, setSnapshot] = useState(() => getCachedRoomState(roomCode));
  const [fen, setFen] = useState(() => getCachedRoomState(roomCode)?.fen || new Chess().fen());
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalSquares, setLegalSquares] = useState([]);
  const [promotionPending, setPromotionPending] = useState(null);
  const [pendingMove, setPendingMove] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const connectionError = !enabled
    ? ''
    : !token
      ? 'Sign in before starting an online game.'
      : getSocketConfigurationError();

  const applySnapshot = useCallback((nextSnapshot) => {
    if (!nextSnapshot?.fen) return;
    try {
      const current = getCachedRoomState(roomCode);
      if (
        current
        && Number.isInteger(current.moveCount)
        && Number.isInteger(nextSnapshot.moveCount)
        && nextSnapshot.moveCount < current.moveCount
      ) {
        return;
      }

      chessRef.current.load(nextSnapshot.fen);
      const playerColor = nextSnapshot.playerColor
        || nextSnapshot.players?.find((player) => player.id === userId)?.color
        || null;
      const normalized = { ...nextSnapshot, playerColor };
      setSnapshot(normalized);
      setFen(nextSnapshot.fen);
      updateCachedRoomState(normalized);
      setSelectedSquare(null);
      setLegalSquares([]);
      setPromotionPending(null);
      setError('');
    } catch {
      setError('The server sent an invalid chess position. Reconnect to resync the game.');
    }
  }, [roomCode, userId]);

  useEffect(() => {
    if (!enabled || !token || !roomCode || connectionError) return undefined;
    const client = getMultiplayerSocket(token);

    let active = true;
    const syncRoom = () => {
      if (!active) return;
      resumeRoom(roomCode, token)
        .then((response) => {
          if (active) {
            setConnected(true);
            setError('');
            applySnapshot(response.state);
          }
        })
        .catch((resumeError) => {
          if (active) {
            setConnected(false);
            setError(resumeError.message || 'Could not reconnect to this room.');
          }
        });
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (socketError) => {
      setConnected(false);
      setError(socketError.message || 'Socket.IO connection failed.');
    };
    const onState = (nextSnapshot) => applySnapshot(nextSnapshot);
    const onPlayerDisconnected = ({ userId: disconnectedUserId }) => {
      setSnapshot((current) => {
        if (!current) return current;
        const nextSnapshot = {
          ...current,
          players: current.players?.map((player) => (
            player.id === disconnectedUserId ? { ...player, connected: false } : player
          )),
        };
        updateCachedRoomState(nextSnapshot);
        return nextSnapshot;
      });
    };

    client.on('connect', syncRoom);
    client.on('disconnect', onDisconnect);
    client.on('connect_error', onConnectError);
    client.on('room:started', onState);
    client.on('game:state', onState);
    client.on('room:expired', onState);
    client.on('player:reconnected', onState);
    client.on('player:disconnected', onPlayerDisconnected);
    if (client.connected) syncRoom();

    return () => {
      active = false;
      client.off('connect', syncRoom);
      client.off('disconnect', onDisconnect);
      client.off('connect_error', onConnectError);
      client.off('room:started', onState);
      client.off('game:state', onState);
      client.off('room:expired', onState);
      client.off('player:reconnected', onState);
      client.off('player:disconnected', onPlayerDisconnected);
    };
  }, [applySnapshot, connectionError, enabled, roomCode, token]);

  const playerColor = snapshot?.playerColor
    || snapshot?.players?.find((player) => player.id === userId)?.color
    || null;
  const turn = snapshot?.turn || 'w';
  const gameOver = snapshot?.status === 'Completed' || snapshot?.status === 'Expired';

  async function submitMove(from, to, promotion) {
    if (pendingMove) return;
    setPendingMove(true);
    setError('');
    try {
      const response = await sendGameMove({ from, to, ...(promotion ? { promotion } : {}) }, token);
      applySnapshot(response.state);
    } catch (moveError) {
      setError(moveError.message || 'The move was rejected by the server.');
    } finally {
      setPendingMove(false);
    }
  }

  function pressSquare(square) {
    if (
      !enabled
      || !connected
      || pendingMove
      || !snapshot
      || snapshot.roomState !== 'Playing'
      || gameOver
      || promotionPending
      || !playerColor
      || turn !== playerColor
    ) {
      return;
    }

    const chess = chessRef.current;
    if (selectedSquare && legalSquares.includes(square)) {
      const promotionMove = chess.moves({ square: selectedSquare, verbose: true })
        .some((move) => move.to === square && move.promotion);
      if (promotionMove) {
        setPromotionPending({ from: selectedSquare, to: square });
        setSelectedSquare(null);
        setLegalSquares([]);
      } else {
        submitMove(selectedSquare, square);
      }
      return;
    }

    const piece = chess.get(square);
    if (piece && piece.color === playerColor) {
      const destinations = [...new Set(
        chess.moves({ square, verbose: true }).map((move) => move.to),
      )];
      setSelectedSquare(square);
      setLegalSquares(destinations);
    } else {
      setSelectedSquare(null);
      setLegalSquares([]);
    }
  }

  function choosePromotion(piece) {
    if (!promotionPending || !['q', 'r', 'b', 'n'].includes(piece)) return;
    submitMove(promotionPending.from, promotionPending.to, piece);
    setPromotionPending(null);
  }

  async function resign() {
    const response = await resignGame(token);
    applySnapshot(response.state);
  }

  async function leave() {
    try {
      if (snapshot?.status === 'Active' && snapshot.roomState === 'Playing') {
        await resign();
      }
    } finally {
      await leaveRoomRequest(token);
      clearRoomCache();
    }
  }

  return {
    fen,
    selectedSquare,
    legalSquares,
    lastMove: snapshot?.lastMove || null,
    promotionPending,
    pendingMove,
    connected,
    roomState: snapshot?.roomState || 'Waiting',
    players: snapshot?.players || [],
    playerColor,
    turn,
    inCheck: Boolean(snapshot?.inCheck),
    gameOver,
    result: resultFromSnapshot(snapshot),
    history: snapshot?.history || [],
    engineError: error || connectionError,
    roomReady: snapshot?.roomState === 'Playing',
    pressSquare,
    choosePromotion,
    cancelPromotion: () => setPromotionPending(null),
    resetGame: () => {},
    undoMove: () => {},
    resign,
    leave,
  };
}
