import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';
import ChessPiece from './ChessPiece';

const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

export default function ChessSquare({
  square,
  piece,
  light,
  selected,
  legalMove,
  lastMove,
  file,
  rank,
  showCoordinates,
  disabled,
  onPress,
  pieceSize,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${piece ? `${piece.color === 'w' ? 'White' : 'Black'} ${NAMES[piece.type]}` : 'Empty'} ${square}`}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.square,
        { backgroundColor: light ? colors.boardLight : colors.boardDark },
        lastMove && styles.lastMove,
        selected && styles.selected,
      ]}
    >
      {piece ? <ChessPiece color={piece.color} type={piece.type} size={pieceSize} /> : null}
      {legalMove ? (
        <View style={piece ? styles.captureHint : styles.moveHint} />
      ) : null}
      {showCoordinates && file ? (
        <Text style={[styles.coordinate, { color: light ? colors.boardDark : colors.boardLight }]}>
          {file}
        </Text>
      ) : null}
      {showCoordinates && rank ? (
        <Text style={[styles.rank, { color: light ? colors.boardDark : colors.boardLight }]}>
          {rank}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  square: {
    position: 'relative',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lastMove: {
    backgroundColor: '#8295ea',
  },
  selected: {
    backgroundColor: '#4267ff',
  },
  moveHint: {
    position: 'absolute',
    width: '26%',
    height: '26%',
    borderRadius: 99,
    backgroundColor: 'rgba(49, 86, 232, 0.34)',
  },
  captureHint: {
    position: 'absolute',
    width: '88%',
    height: '88%',
    borderRadius: 99,
    borderWidth: 3,
    borderColor: 'rgba(49, 86, 232, 0.7)',
  },
  coordinate: {
    position: 'absolute',
    left: 3,
    bottom: 1,
    fontSize: 9,
    fontWeight: '700',
  },
  rank: {
    position: 'absolute',
    right: 3,
    top: 1,
    fontSize: 9,
    fontWeight: '700',
  },
});
