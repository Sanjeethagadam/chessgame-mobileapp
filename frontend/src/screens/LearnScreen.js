import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import ChessPiece from '../components/ChessPiece';
import { PageHeader, Panel, Screen, SectionTitle } from '../components/ui';
import { colors, spacing } from '../constants/theme';

const PIECES = [
  {
    type: 'k',
    name: 'King',
    summary: 'The most important piece. Keep your king safe.',
    movement: 'Moves one square in any direction. A king cannot move to a square attacked by an opponent.',
  },
  {
    type: 'q',
    name: 'Queen',
    summary: 'The most mobile piece on the board.',
    movement: 'Moves any number of squares horizontally, vertically, or diagonally, as long as its path is clear.',
  },
  {
    type: 'r',
    name: 'Rook',
    summary: 'A powerful piece on open ranks and files.',
    movement: 'Moves any number of squares horizontally or vertically, as long as its path is clear.',
  },
  {
    type: 'b',
    name: 'Bishop',
    summary: 'Controls diagonals across the board.',
    movement: 'Moves any number of squares diagonally, as long as its path is clear. A bishop stays on the same square color.',
  },
  {
    type: 'n',
    name: 'Knight',
    summary: 'The only piece that can jump over others.',
    movement: 'Moves in an L shape: two squares in one direction, then one square at a right angle.',
  },
  {
    type: 'p',
    name: 'Pawn',
    summary: 'Small steps can lead to a promotion.',
    movement: 'Moves forward one square, or two from its starting square if clear. It captures one square diagonally forward.',
  },
];

export default function LearnScreen() {
  const [selectedPiece, setSelectedPiece] = useState(PIECES[0]);

  return (
    <Screen>
      <PageHeader
        title="Learn chess"
        subtitle="Get to know the pieces and their moves."
        onBack={() => router.replace('/home')}
      />
      <Panel style={styles.featureCard}>
        <View style={styles.pieceArt}>
          <ChessPiece color="w" type={selectedPiece.type} size={86} />
        </View>
        <Text style={styles.eyebrow}>CHESS PIECE</Text>
        <Text style={styles.pieceTitle}>The {selectedPiece.name}</Text>
        <Text style={styles.pieceSummary}>{selectedPiece.summary}</Text>
        <View style={styles.divider} />
        <Text style={styles.sectionLabel}>How it moves</Text>
        <Text style={styles.movement}>{selectedPiece.movement}</Text>
      </Panel>

      <SectionTitle title="Explore the pieces" />
      <View style={styles.pieceGrid}>
        {PIECES.map((piece) => {
          const selected = selectedPiece.type === piece.type;
          return (
            <Pressable
              key={piece.type}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setSelectedPiece(piece)}
              style={({ pressed }) => [
                styles.pieceOption,
                selected && styles.pieceOptionSelected,
                pressed && styles.pieceOptionPressed,
              ]}
            >
              <ChessPiece color="w" type={piece.type} size={32} />
              <Text style={[styles.pieceOptionName, selected && styles.pieceOptionNameSelected]}>
                {piece.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  featureCard: {
    padding: spacing.lg,
    marginBottom: spacing.xl,
    backgroundColor: colors.surface,
  },
  pieceArt: {
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    borderRadius: 20,
    backgroundColor: colors.accentSurface,
  },
  eyebrow: {
    color: colors.accentPressed,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  pieceTitle: {
    color: colors.text,
    fontSize: 25,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  pieceSummary: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  sectionLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  movement: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  pieceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pieceOption: {
    width: '31%',
    minHeight: 92,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pieceOptionSelected: {
    borderColor: colors.accentPressed,
    backgroundColor: colors.accentSurface,
  },
  pieceOptionPressed: {
    opacity: 0.8,
  },
  pieceOptionName: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  pieceOptionNameSelected: {
    color: colors.text,
  },
});
