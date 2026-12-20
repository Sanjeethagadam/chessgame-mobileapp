import { StyleSheet, Text } from 'react-native';
import { colors } from '../constants/theme';

const PIECES = {
  wk: '♔',
  wq: '♕',
  wr: '♖',
  wb: '♗',
  wn: '♘',
  wp: '♙',
  bk: '♚',
  bq: '♛',
  br: '♜',
  bb: '♝',
  bn: '♞',
  bp: '♟',
};

export default function ChessPiece({ color, type, size }) {
  return (
    <Text
      accessibilityLabel={`${color === 'w' ? 'White' : 'Black'} ${type}`}
      style={[
        styles.piece,
        { fontSize: size },
        color === 'w' ? styles.whitePiece : styles.blackPiece,
      ]}
    >
      {PIECES[`${color}${type}`]}
    </Text>
  );
}

const styles = StyleSheet.create({
  piece: {
    zIndex: 2,
    includeFontPadding: false,
    textAlign: 'center',
  },
  whitePiece: {
    color: colors.whitePiece,
    textShadowColor: '#252d45',
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 2,
  },
  blackPiece: {
    color: colors.blackPiece,
  },
});
