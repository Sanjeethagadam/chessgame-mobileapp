import { useEffect, useState } from 'react';
import { chooseComputerMove } from '../services/chessService';
import {
  createChessGame,
  getGameState,
  getLegalDestinations,
  playLegalMove,
  undoChessTurn,
} from '../utils/chessLogic';

export default function useChessGame({
  computerEnabled,
  playerColor,
  difficulty,
}) {
  const [game] = useState(createChessGame);
  const [fen, setFen] = useState(() => game.fen());
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalSquares, setLegalSquares] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [promotionPending, setPromotionPending] = useState(null);
  const [engineError, setEngineError] = useState('');

  function syncGame(move) {
    setFen(game.fen());
    setLastMove(move ? { from: move.from, to: move.to } : null);
    setSelectedSquare(null);
    setLegalSquares([]);
    setPromotionPending(null);
  }

  function pressSquare(square) {
    if (promotionPending) return;
    if (game.isGameOver()) return;
    if (computerEnabled && game.turn() !== playerColor) return;

    if (selectedSquare && legalSquares.includes(square)) {
      const promotionMove = game.moves({ square: selectedSquare, verbose: true })
        .some((move) => move.to === square && move.promotion);
      if (promotionMove) {
        setPromotionPending({ from: selectedSquare, to: square });
        setSelectedSquare(null);
        setLegalSquares([]);
        return;
      }

      const move = playLegalMove(game, selectedSquare, square);
      if (move) syncGame(move);
      return;
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
      setSelectedSquare(square);
      setLegalSquares(getLegalDestinations(game, square));
      return;
    }

    setSelectedSquare(null);
    setLegalSquares([]);
  }

  function choosePromotion(piece) {
    if (!promotionPending) return;
    const move = playLegalMove(game, promotionPending.from, promotionPending.to, piece);
    if (move) syncGame(move);
  }

  function cancelPromotion() {
    setPromotionPending(null);
  }

  function resetGame() {
    game.reset();
    setFen(game.fen());
    setSelectedSquare(null);
    setLegalSquares([]);
    setLastMove(null);
    setPromotionPending(null);
    setEngineError('');
  }

  function undoMove() {
    setPromotionPending(null);
    if (!undoChessTurn(game, computerEnabled, playerColor)) return;
    setFen(game.fen());
    setSelectedSquare(null);
    setLegalSquares([]);
    const history = game.history({ verbose: true });
    const previousMove = history[history.length - 1];
    setLastMove(previousMove ? { from: previousMove.from, to: previousMove.to } : null);
    setEngineError('');
  }

  useEffect(() => {
    if (!computerEnabled || game.isGameOver() || game.turn() === playerColor) return undefined;

    let cancelled = false;
    async function playComputerTurn() {
      try {
        const computerColor = game.turn();
        const move = await chooseComputerMove(
          fen,
          computerColor,
          difficulty,
          () => cancelled,
        );
        if (!cancelled && move && game.fen() === fen && game.turn() === computerColor) {
          const played = game.move({
            from: move.from,
            to: move.to,
            promotion: move.promotion || 'q',
          });
          if (played) {
            setFen(game.fen());
            setLastMove({ from: played.from, to: played.to });
            setSelectedSquare(null);
            setLegalSquares([]);
            setPromotionPending(null);
          }
        }
      } catch (error) {
        if (!cancelled && error.name !== 'AbortError') {
          setEngineError(error.message || 'The computer could not make a move.');
        }
      }
    }

    const timer = setTimeout(playComputerTurn, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [computerEnabled, difficulty, fen, game, playerColor]);

  const thinking = computerEnabled && !game.isGameOver() && game.turn() !== playerColor;
  const position = getGameState(game);

  return {
    fen,
    selectedSquare,
    legalSquares,
    lastMove,
    promotionPending,
    thinking,
    engineError,
    turn: position.turn,
    inCheck: position.inCheck,
    gameOver: position.gameOver,
    result: position.result,
    history: position.history,
    pressSquare,
    choosePromotion,
    cancelPromotion,
    resetGame,
    undoMove,
  };
}
