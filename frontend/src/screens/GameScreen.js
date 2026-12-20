import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import ChessBoard from '../components/ChessBoard';
import ChessPiece from '../components/ChessPiece';
import { Button, PageHeader, Panel, Screen, SectionTitle } from '../components/ui';
import { colors, spacing } from '../constants/theme';
import { useAppSettings, useSession } from '../context/AppContext';
import useOnlineChessGame from '../hooks/useOnlineChessGame';
import useChessGame from '../hooks/useChessGame';
import { saveComputerResult } from '../services/historyService';

function firstParam(value) {
  return Array.isArray(value) ? value[0] : value;
}

export default function GameScreen() {
  const params = useLocalSearchParams();
  const mode = firstParam(params.mode) || 'computer';
  const roomCode = firstParam(params.roomCode);
  const difficulty = firstParam(params.difficulty) || 'medium';
  const color = firstParam(params.color) === 'black' ? 'b' : 'w';
  const multiplayer = mode === 'multiplayer';
  const { showCoordinates, showLegalMoves } = useAppSettings();
  const { session } = useSession();
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [resultSaveMessage, setResultSaveMessage] = useState('');
  const lastSaveKey = useRef('');
  const [flipped, setFlipped] = useState(color === 'b');
  const localGame = useChessGame({
    computerEnabled: !multiplayer,
    playerColor: color,
    difficulty,
  });
  const onlineGame = useOnlineChessGame({
    enabled: multiplayer,
    roomCode,
    token: session?.token,
    userId: session?.user?.id,
  });
  const game = multiplayer ? onlineGame : localGame;
  const playerColor = multiplayer ? onlineGame.playerColor : color;
  const boardFlipped = multiplayer ? (playerColor === 'b') !== flipped : flipped;
  const saveStatusMessage = !multiplayer && game.gameOver && !session?.token
    ? 'Sign in to save this result to game history.'
    : resultSaveMessage;
  const whitePlayer = onlineGame.players.find((player) => player.color === 'w');
  const blackPlayer = onlineGame.players.find((player) => player.color === 'b');
  const topPlayerColor = playerColor === 'w' ? 'b' : 'w';
  const topPlayer = topPlayerColor === 'w' ? whitePlayer : blackPlayer;
  const currentPlayerName = session?.user?.fullName || session?.user?.name || 'You';

  const activeColor = game.turn === 'w' ? 'White' : 'Black';
  const turnLabel = game.inCheck
    ? `${activeColor} is in check`
    : `${activeColor} to move`;
  const movePairs = [];
  for (let index = 0; index < game.history.length; index += 2) {
    movePairs.push({
      number: Math.floor(index / 2) + 1,
      white: game.history[index],
      black: game.history[index + 1],
    });
  }
  const resultMoves = JSON.stringify(game.history.map(({ from, to, promotion }) => ({
    from,
    to,
    ...(promotion ? { promotion } : {}),
  })));

  useEffect(() => {
    if (multiplayer || !game.gameOver || resultMoves === '[]') {
      if (!multiplayer && !game.gameOver && resultMoves === '[]') {
        lastSaveKey.current = '';
      }
      return undefined;
    }
    if (!session?.token) return undefined;

    const requestKey = `${session.token}:${color}:${resultMoves}:${saveAttempt}`;
    if (lastSaveKey.current === requestKey) return undefined;
    lastSaveKey.current = requestKey;

    setResultSaveMessage('Saving result to your game history…');
    saveComputerResult({
      moves: JSON.parse(resultMoves),
      playerColor: color,
    }, session.token)
      .then(() => {
        if (lastSaveKey.current === requestKey) {
          setResultSaveMessage('Result saved to your game history.');
        }
      })
      .catch((error) => {
        if (lastSaveKey.current === requestKey) {
          setResultSaveMessage(`Result not saved: ${error.message}`);
        }
      });
    return undefined;
  }, [color, game.gameOver, multiplayer, resultMoves, saveAttempt, session?.token]);

  async function completeExit() {
    if (multiplayer) {
      try {
        await onlineGame.leave();
      } catch (error) {
        Alert.alert(
          'Room connection lost',
          error.message || 'The server will detect the disconnection and allow a short reconnect window.',
        );
      }
    }
    router.replace('/home');
  }

  function exitGame() {
    if (multiplayer && onlineGame.roomState === 'Playing' && !onlineGame.gameOver) {
      Alert.alert(
        'Leave this game?',
        'Leaving an active online game counts as a resignation.',
        [
          { text: 'Stay', style: 'cancel' },
          { text: 'Resign and leave', style: 'destructive', onPress: completeExit },
        ],
      );
      return;
    }
    completeExit();
  }

  function confirmResignation() {
    Alert.alert(
      'Resign this game?',
      'Your opponent will be recorded as the winner.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Resign',
          style: 'destructive',
          onPress: () => onlineGame.resign().catch((error) => {
            Alert.alert('Could not resign', error.message || 'Check your connection and try again.');
          }),
        },
      ],
    );
  }

  async function shareRoom() {
    if (!roomCode) return;
    try {
      await Share.share({
        message: `Join my ChessMate game with room code ${roomCode}.`,
      });
    } catch (error) {
      Alert.alert('Unable to share room', error.message || 'Please share the room code manually.');
    }
  }

  return (
    <Screen contentStyle={styles.screen}>
      <PageHeader
        title={multiplayer ? 'Online room' : 'Computer game'}
        subtitle={multiplayer && roomCode ? `Room code · ${roomCode}` : `${difficulty.charAt(0).toUpperCase()}${difficulty.slice(1)} level`}
        onBack={exitGame}
      />

      <View style={styles.playerRow}>
        <PlayerBadge
          color={topPlayerColor === 'w' ? 'White' : 'Black'}
          label={multiplayer ? topPlayer?.fullName || (onlineGame.roomState === 'Waiting' ? 'Waiting for player' : 'Opponent') : 'Computer'}
          active={multiplayer
            ? game.turn === topPlayerColor && !game.gameOver
            : game.turn !== color && !game.gameOver}
          top
        />
      </View>

      <Panel style={[styles.turnPanel, game.inCheck && styles.checkPanel]}>
        <View style={[
          styles.turnDot,
          game.turn === 'w' ? styles.whiteDot : styles.blackDot,
          game.inCheck && styles.checkDot,
        ]}
        />
        <Text style={styles.turnText}>
          {multiplayer
            ? !onlineGame.connected
              ? 'Connecting to the online game…'
              : onlineGame.roomState === 'Waiting'
                ? 'Waiting for your opponent to join'
                : !topPlayer?.connected
                  ? 'Opponent disconnected · waiting to reconnect'
                  : game.result
                    ? `${game.result.title} · ${game.result.description}`
                    : turnLabel
            : game.promotionPending
              ? 'Choose a promotion piece'
            : game.thinking
              ? 'Computer is thinking…'
              : game.result
                ? `${game.result.title} · ${game.result.description}`
                : turnLabel}
        </Text>
      </Panel>

      <ChessBoard
        fen={game.fen}
        selectedSquare={game.selectedSquare}
        legalSquares={game.legalSquares}
        lastMove={game.lastMove}
        onPressSquare={game.pressSquare}
        flipped={boardFlipped}
        showCoordinates={showCoordinates}
        showLegalMoves={showLegalMoves}
        disabled={multiplayer
          ? !onlineGame.connected
            || !onlineGame.roomReady
            || onlineGame.gameOver
            || onlineGame.pendingMove
            || game.turn !== onlineGame.playerColor
            || Boolean(game.promotionPending)
          : game.gameOver || game.thinking || Boolean(game.promotionPending)}
      />

      {game.promotionPending ? (
        <Panel style={styles.promotionPanel}>
          <View style={styles.promotionHeader}>
            <Text style={styles.promotionTitle}>Promote pawn to</Text>
            <Pressable
              accessibilityRole="button"
              onPress={game.cancelPromotion}
              style={styles.cancelPromotion}
            >
              <Text style={styles.cancelPromotionText}>Cancel</Text>
            </Pressable>
          </View>
          <View style={styles.promotionChoices}>
            {[
              { type: 'q', name: 'Queen' },
              { type: 'r', name: 'Rook' },
              { type: 'b', name: 'Bishop' },
              { type: 'n', name: 'Knight' },
            ].map((piece) => (
              <Pressable
                key={piece.type}
                accessibilityRole="button"
                accessibilityLabel={`Promote to ${piece.name}`}
                onPress={() => game.choosePromotion(piece.type)}
                style={({ pressed }) => [styles.promotionChoice, pressed && styles.promotionPressed]}
              >
                <ChessPiece color={game.turn} type={piece.type} size={32} />
                <Text style={styles.promotionChoiceLabel}>{piece.name}</Text>
              </Pressable>
            ))}
          </View>
        </Panel>
      ) : null}

      <View style={styles.playerRow}>
        <PlayerBadge
          color={playerColor === 'b' ? 'Black' : 'White'}
          label={multiplayer ? currentPlayerName : 'You'}
          active={multiplayer
            ? game.turn === onlineGame.playerColor && !game.gameOver
            : game.turn === color && !game.gameOver}
        />
      </View>

      {multiplayer ? (
        <Panel style={styles.multiplayerNote}>
          <View style={styles.roomHeader}>
            <View>
              <Text style={styles.noteTitle}>Room code</Text>
              <Text selectable style={styles.roomCode}>{roomCode || '------'}</Text>
            </View>
            <Button label="Share" variant="secondary" onPress={shareRoom} style={styles.shareButton} />
          </View>
          <Text style={styles.noteBody}>
            {onlineGame.connected
              ? `${onlineGame.roomState === 'Waiting' ? 'Room is waiting for a second player.' : 'Connected · moves are validated by the server.'}`
              : 'Reconnecting. Your game state will resync automatically.'}
          </Text>
        </Panel>
      ) : (
        <Text style={styles.engineLabel}>
          Local game · legal moves enforced on this device
        </Text>
      )}
      {game.engineError ? <Text style={styles.errorText}>{game.engineError}</Text> : null}

      {game.gameOver && game.result ? (
        <Panel accessibilityRole="alert" style={styles.gameOverPanel}>
          <Text style={styles.gameOverEyebrow}>GAME OVER</Text>
          <Text style={styles.gameOverTitle}>{game.result.title}</Text>
          <Text style={styles.gameOverDescription}>{game.result.description}</Text>
          {!multiplayer ? (
            <>
              <Text style={styles.resultSaveMessage}>{saveStatusMessage}</Text>
              {saveStatusMessage.startsWith('Result not saved:') ? (
                <Button
                  label="Retry saving result"
                  variant="secondary"
                  onPress={() => setSaveAttempt((attempt) => attempt + 1)}
                  style={styles.retrySaveButton}
                />
              ) : null}
            </>
          ) : null}
          <View style={styles.gameOverActions}>
            <Button
              label={multiplayer ? 'Return home' : 'Play again'}
              onPress={multiplayer ? completeExit : game.resetGame}
              style={styles.gameOverButton}
            />
            <Button
              label="Exit game"
              variant="secondary"
              onPress={completeExit}
              style={styles.gameOverButton}
            />
          </View>
        </Panel>
      ) : null}

      <View style={styles.controls}>
        <Button label="Undo" variant="secondary" onPress={game.undoMove} disabled={multiplayer || !game.lastMove} style={styles.controlButton} />
        <Button label="Flip" variant="secondary" onPress={() => setFlipped((value) => !value)} style={styles.controlButton} />
        <Button
          label={multiplayer ? 'Resign' : 'Restart'}
          variant="subtle"
          onPress={multiplayer ? confirmResignation : game.resetGame}
          disabled={multiplayer ? game.gameOver || onlineGame.roomState !== 'Playing' : false}
          style={styles.controlButton}
        />
      </View>

      <View style={styles.historySection}>
        <SectionTitle title="Move history" />
        <Panel style={styles.historyPanel}>
          {movePairs.length === 0 ? (
            <Text style={styles.emptyHistory}>Moves will appear here as you play.</Text>
          ) : (
            movePairs.slice(-6).map((pair) => (
              <View key={pair.number} style={styles.historyRow}>
                <Text style={styles.moveNumber}>{pair.number}.</Text>
                <Text style={styles.moveSan}>{pair.white?.san || '—'}</Text>
                <Text style={styles.moveSan}>{pair.black?.san || '—'}</Text>
              </View>
            ))
          )}
        </Panel>
      </View>

      <Pressable accessibilityRole="button" onPress={exitGame} style={styles.homeLink}>
        <Text style={styles.homeLinkText}>Exit game</Text>
      </Pressable>
    </Screen>
  );
}

function PlayerBadge({ color, label, active, top = false }) {
  return (
    <View style={[styles.playerBadge, active && styles.playerActive]}>
      <View style={[styles.pieceAvatar, color === 'White' ? styles.whiteAvatar : styles.blackAvatar]}>
        <Text style={[styles.avatarPiece, color === 'White' ? styles.whiteAvatarPiece : styles.blackAvatarPiece]}>
          {color === 'White' ? '♙' : '♟'}
        </Text>
      </View>
      <View style={styles.playerCopy}>
        <Text style={styles.playerName}>{label}</Text>
        <Text style={styles.playerColor}>{color} pieces</Text>
      </View>
      {active ? (
        <Text style={styles.opponentTag}>TO MOVE</Text>
      ) : top ? (
        <Text style={styles.opponentTag}>OPPONENT</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'stretch',
  },
  playerRow: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 480,
  },
  playerBadge: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    marginVertical: spacing.xs,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  playerActive: {
    borderColor: colors.accentPressed,
    backgroundColor: colors.accentSurface,
  },
  pieceAvatar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  whiteAvatar: {
    backgroundColor: colors.boardLight,
  },
  blackAvatar: {
    backgroundColor: colors.surfaceRaised,
  },
  avatarPiece: {
    fontSize: 26,
  },
  whiteAvatarPiece: {
    color: colors.whitePiece,
    textShadowColor: '#252d45',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  blackAvatarPiece: {
    color: colors.text,
  },
  playerCopy: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  playerName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  playerColor: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 2,
  },
  opponentTag: {
    color: colors.accentPressed,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  turnPanel: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: 13,
  },
  checkPanel: {
    borderColor: colors.danger,
    backgroundColor: '#321d31',
  },
  turnDot: {
    width: 10,
    height: 10,
    borderRadius: 99,
    marginRight: spacing.sm,
  },
  whiteDot: {
    backgroundColor: colors.whitePiece,
    borderWidth: 1,
    borderColor: colors.border,
  },
  blackDot: {
    backgroundColor: colors.blackPiece,
  },
  checkDot: {
    backgroundColor: colors.danger,
  },
  turnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  engineLabel: {
    color: colors.muted,
    fontSize: 10,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  multiplayerNote: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
  },
  roomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roomCode: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 4,
    marginTop: spacing.xs,
  },
  shareButton: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  noteTitle: {
    color: colors.accentPressed,
    fontSize: 13,
    fontWeight: '700',
  },
  noteBody: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  controls: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  controlButton: {
    flex: 1,
    minHeight: 45,
    paddingHorizontal: spacing.xs,
  },
  homeLink: {
    alignItems: 'center',
    padding: spacing.md,
  },
  homeLinkText: {
    color: colors.muted,
    fontSize: 12,
  },
  gameOverPanel: {
    alignItems: 'center',
    marginTop: spacing.md,
    borderColor: colors.accentPressed,
    backgroundColor: colors.accentSurface,
  },
  gameOverEyebrow: {
    color: colors.accentPressed,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  gameOverTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  gameOverDescription: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 4,
  },
  resultSaveMessage: {
    color: colors.muted,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: spacing.sm,
  },
  retrySaveButton: {
    minHeight: 40,
    marginTop: spacing.sm,
  },
  gameOverActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  gameOverButton: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  historySection: {
    marginTop: spacing.md,
  },
  historyPanel: {
    gap: spacing.xs,
  },
  historyRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
  },
  moveNumber: {
    width: 36,
    color: colors.muted,
    fontSize: 11,
  },
  moveSan: {
    flex: 1,
    color: colors.text,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  emptyHistory: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
  promotionPanel: {
    marginTop: spacing.md,
  },
  promotionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  promotionTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  cancelPromotion: {
    padding: spacing.xs,
  },
  cancelPromotionText: {
    color: colors.muted,
    fontSize: 11,
  },
  promotionChoices: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  promotionChoice: {
    flex: 1,
    minHeight: 65,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  promotionChoiceLabel: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 2,
  },
  promotionPressed: {
    backgroundColor: colors.accentSurface,
  },
});
