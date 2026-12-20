import { Chess } from 'chess.js';

export function createChessGame() {
  return new Chess();
}

export function getLegalDestinations(game, square) {
  return [...new Set(game.moves({ square, verbose: true }).map((move) => move.to))];
}

export function playLegalMove(game, from, to, promotion = 'q') {
  const candidate = game.moves({ square: from, verbose: true }).find((move) => (
    move.to === to && (!move.promotion || move.promotion === promotion)
  ));
  if (!candidate) return null;

  return game.move({
    from,
    to,
    ...(candidate.promotion ? { promotion: candidate.promotion } : {}),
  });
}

export function undoChessTurn(game, computerEnabled, playerColor) {
  const computerMovedLast = computerEnabled && game.turn() === playerColor;
  const move = game.undo();
  if (!move) return false;

  if (computerMovedLast && game.history().length > 0) game.undo();
  return true;
}

export function getGameState(game) {
  const turn = game.turn();
  const checkmate = game.isCheckmate();
  const stalemate = game.isStalemate();
  const threefoldRepetition = game.isThreefoldRepetition();
  const insufficientMaterial = game.isInsufficientMaterial();
  const fiftyMoveDraw = game.isDrawByFiftyMoves();
  const drawn = game.isDraw();

  let result = null;
  if (checkmate) {
    result = {
      type: 'checkmate',
      title: 'Checkmate',
      description: `${turn === 'w' ? 'Black' : 'White'} wins`,
    };
  } else if (stalemate) {
    result = { type: 'draw', title: 'Draw', description: 'Stalemate' };
  } else if (threefoldRepetition) {
    result = { type: 'draw', title: 'Draw', description: 'Threefold repetition' };
  } else if (insufficientMaterial) {
    result = { type: 'draw', title: 'Draw', description: 'Insufficient material' };
  } else if (fiftyMoveDraw) {
    result = { type: 'draw', title: 'Draw', description: '50-move rule' };
  } else if (drawn) {
    result = { type: 'draw', title: 'Draw', description: 'Draw by game rules' };
  }

  return {
    turn,
    inCheck: game.isCheck(),
    gameOver: game.isGameOver(),
    result,
    history: game.history({ verbose: true }),
  };
}
