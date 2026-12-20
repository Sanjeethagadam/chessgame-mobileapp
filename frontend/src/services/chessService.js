import { Chess } from 'chess.js';

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 0,
};

const MATE_SCORE = 100000;
const YIELD_INTERVAL = 64;

function isCancelled(shouldCancel) {
  return shouldCancel && shouldCancel();
}

function compareMoves(left, right) {
  const score = (move) => {
    const capturedValue = move.captured ? PIECE_VALUES[move.captured] : 0;
    const promotionValue = move.promotion ? PIECE_VALUES[move.promotion] : 0;
    const checkBonus = move.san.includes('#') ? 10000 : move.san.includes('+') ? 50 : 0;
    return capturedValue * 10 + promotionValue + checkBonus;
  };
  return score(right) - score(left);
}

function evaluate(game, computerColor, depth) {
  if (game.isCheckmate()) {
    return game.turn() === computerColor
      ? -MATE_SCORE - depth
      : MATE_SCORE + depth;
  }
  if (game.isDraw()) return 0;

  const board = game.board();
  const nonKingCount = board.flat().filter((piece) => piece && piece.type !== 'k').length;
  return board.reduce((total, rank, row) => (
    total + rank.reduce((score, piece, col) => {
      if (!piece) return score;

      const relativeRow = piece.color === 'w' ? 7 - row : row;
      const centerDistance = Math.abs(3.5 - row) + Math.abs(3.5 - col);
      let positionalValue = 0;

      if (piece.type === 'p') positionalValue = relativeRow * 7;
      if (piece.type === 'n' || piece.type === 'b') positionalValue = (7 - centerDistance) * 5;
      if (piece.type === 'q') positionalValue = (7 - centerDistance) * 2;
      if (piece.type === 'r' && relativeRow === 1) positionalValue = 18;
      if (piece.type === 'k' && nonKingCount <= 6) {
        positionalValue = (7 - centerDistance) * 3;
      }

      const value = PIECE_VALUES[piece.type] + positionalValue;
      return score + (piece.color === computerColor ? value : -value);
    }, 0)
  ), 0);
}

async function search(game, depth, alpha, beta, computerColor, context) {
  context.nodes += 1;
  if (context.nodes % YIELD_INTERVAL === 0) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  if (isCancelled(context.shouldCancel)) {
    const error = new Error('Computer search cancelled.');
    error.name = 'AbortError';
    throw error;
  }
  if (depth === 0 || game.isGameOver()) return evaluate(game, computerColor, depth);

  const maximizing = game.turn() === computerColor;
  let best = maximizing ? -Infinity : Infinity;

  const moves = game.moves({ verbose: true }).sort(compareMoves);
  for (const move of moves) {
    game.move({ from: move.from, to: move.to, promotion: move.promotion });
    const score = await search(game, depth - 1, alpha, beta, computerColor, context);
    game.undo();

    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break;
  }

  return best;
}

export async function chooseComputerMove(
  fen,
  computerColor,
  difficulty = 'medium',
  shouldCancel = () => false,
) {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0 || isCancelled(shouldCancel)) return null;

  if (difficulty === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === 'hard' ? 4 : 2;
  let bestScore = -Infinity;
  let bestMoves = [];
  let alpha = -Infinity;
  const context = { nodes: 0, shouldCancel };

  for (const move of moves.sort(compareMoves)) {
    game.move({ from: move.from, to: move.to, promotion: move.promotion });
    const score = await search(game, depth - 1, alpha, Infinity, computerColor, context);
    game.undo();

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
    alpha = Math.max(alpha, bestScore);
  }

  return bestMoves.length
    ? bestMoves[Math.floor(Math.random() * bestMoves.length)]
    : null;
}
