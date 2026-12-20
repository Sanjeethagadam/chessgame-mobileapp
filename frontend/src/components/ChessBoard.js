import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Chess } from 'chess.js';
import ChessSquare from './ChessSquare';

const FILES = 'abcdefgh';

export default function ChessBoard({
  fen,
  selectedSquare,
  legalSquares = [],
  lastMove,
  onPressSquare,
  flipped = false,
  showCoordinates = true,
  showLegalMoves = true,
  disabled = false,
}) {
  const { width } = useWindowDimensions();
  const boardSize = Math.max(0, Math.min(width - 48, 480));
  const board = useMemo(() => new Chess(fen).board(), [fen]);

  return (
    <View
      accessibilityLabel="Chessboard, eight rows and eight columns"
      style={[styles.board, { width: boardSize, height: boardSize }]}
    >
      {Array.from({ length: 8 }, (_, displayRow) => {
        const row = flipped ? 7 - displayRow : displayRow;
        return (
          <View key={`row-${row}`} style={styles.row}>
            {Array.from({ length: 8 }, (_, displayCol) => {
              const col = flipped ? 7 - displayCol : displayCol;
              const square = `${FILES[col]}${8 - row}`;
              const piece = board[row][col];
              const isSelected = selectedSquare === square;
              const isLegal = showLegalMoves && legalSquares.includes(square);
              const isLastMove = lastMove?.from === square || lastMove?.to === square;
              const light = (row + col) % 2 === 0;

              return (
                <ChessSquare
                  key={square}
                  square={square}
                  piece={piece}
                  light={light}
                  selected={isSelected}
                  legalMove={isLegal}
                  lastMove={isLastMove}
                  file={displayRow === 7 ? FILES[col] : null}
                  rank={displayCol === 0 ? 8 - row : null}
                  showCoordinates={showCoordinates}
                  disabled={disabled}
                  onPress={() => onPressSquare(square)}
                  pieceSize={boardSize / 10.5}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    overflow: 'hidden',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#303a5c',
    alignSelf: 'center',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
  },
});
