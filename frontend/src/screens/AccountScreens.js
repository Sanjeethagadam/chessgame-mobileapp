import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useRootNavigationState } from 'expo-router';
import { Button, EmptyState, InlineError, PageHeader, Panel, Screen, ToggleRow } from '../components/ui';
import { colors, spacing } from '../constants/theme';
import { useAppSettings, useSession } from '../context/AppContext';
import { getProfile } from '../services/authService';
import { getGameById, getGameHistory } from '../services/historyService';
import { showAlert } from '../services/platformFeedback';

export function GameHistoryScreen() {
  const { session } = useSession();
  const [historyResult, setHistoryResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const token = session?.token;
  const requestKey = `${token || ''}:${attempt}`;

  useEffect(() => {
    let active = true;
    if (!token) return () => { active = false; };

    getGameHistory(token)
      .then((games) => {
        if (active) setHistoryResult({ key: requestKey, games, error: '' });
      })
      .catch((requestError) => {
        if (active) {
          setHistoryResult({
            key: requestKey,
            games: [],
            error: requestError.message || 'Game history could not be loaded.',
          });
        }
      });

    return () => { active = false; };
  }, [token, requestKey]);

  const loading = Boolean(token) && historyResult?.key !== requestKey;
  const games = historyResult?.key === requestKey ? historyResult.games : [];
  const error = historyResult?.key === requestKey ? historyResult.error : '';

  async function openGameDetails(gameId) {
    try {
      const game = await getGameById(gameId, token);
      const moves = Array.isArray(game.moves) ? game.moves.map((move) => move.san).join(' ') : '';
      showAlert(
        'Game result',
        `${game.playerResult || game.result || 'Completed'} · ${game.opponentName || 'Opponent'}\n\n${moves || 'No move record available.'}`,
      );
    } catch (requestError) {
      showAlert('Could not load game', requestError.message || 'Game details are unavailable.');
    }
  }

  return (
    <Screen>
      <PageHeader title="Game history" subtitle="Your completed games, synced from your account." onBack={() => router.replace('/home')} />
      {!session ? (
        <EmptyState
          title="Sign in to see your games"
          message="Guest games are not saved or presented as account history."
          action="Sign in"
          onAction={() => router.push('/login')}
        />
      ) : loading ? (
        <Text style={styles.stateText}>Loading your games…</Text>
      ) : error ? (
        <>
          <InlineError>{error}</InlineError>
          <Button label="Try again" variant="secondary" onPress={() => setAttempt((value) => value + 1)} />
        </>
      ) : games.length === 0 ? (
        <EmptyState title="No games yet" message="Completed games will appear here once they are available from the server." />
      ) : (
        games.map((game, index) => {
          const gameId = game.id || game._id;
          return (
            <Pressable
              key={gameId || `${game.playedAt}-${index}`}
              accessibilityRole="button"
              onPress={() => gameId && openGameDetails(gameId)}
            >
              <Panel style={styles.historyCard}>
                <View style={styles.historyTop}>
                  <Text style={styles.historyOpponent}>{game.opponentName || 'Opponent'}</Text>
                  <Text style={styles.historyResult}>{game.playerResult || game.result || 'Completed'}</Text>
                </View>
                <Text style={styles.historyMeta}>
                  {[game.mode, game.timeControl, game.playedAt ? new Date(game.playedAt).toLocaleDateString() : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </Panel>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

export function UserProfileScreen() {
  const { session, sessionError, signOut } = useSession();
  const [profileResult, setProfileResult] = useState(null);
  const [profileErrorResult, setProfileErrorResult] = useState(null);
  const requestLoginRedirect = useRouteToLoginAfterSignOut();

  useEffect(() => {
    let active = true;
    if (!session?.token) return () => { active = false; };

    getProfile(session.token)
      .then((profile) => {
        if (active) setProfileResult({ token: session.token, user: profile });
      })
      .catch((error) => {
        if (active) {
          setProfileErrorResult({
            token: session.token,
            message: error.message || 'Profile could not be refreshed.',
          });
        }
      });

    return () => { active = false; };
  }, [session]);
  const user = session
    ? profileResult?.token === session.token ? profileResult.user : session.user
    : null;
  const profileError = session && profileErrorResult?.token === session.token
    ? profileErrorResult.message
    : '';

  async function leaveAccount() {
    try {
      await signOut();
    } catch (error) {
      showAlert('Signed out on this device', error?.message || 'The server could not be notified.');
    } finally {
      requestLoginRedirect();
    }
  }

  return (
    <Screen>
      <PageHeader title="Your profile" subtitle="Account details from your active session." onBack={() => router.replace('/home')} />
      {sessionError ? <InlineError>{sessionError}</InlineError> : null}
      {profileError ? <InlineError>{profileError}</InlineError> : null}
      {user ? (
        <>
          <Panel style={styles.profilePanel}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{String(user.name || user.email || '?').slice(0, 1).toUpperCase()}</Text>
            </View>
            <Text style={styles.profileName}>{user.name || 'ChessMate player'}</Text>
            <Text style={styles.profileEmail}>{user.email || 'Email not provided by server'}</Text>
          </Panel>
          <Panel style={styles.infoPanel}>
            <ProfileDetail label="Account status" value="Signed in" />
            <ProfileDetail label="Game record" value="Available in Game history when synced" />
          </Panel>
          <Button label="Sign out" variant="secondary" onPress={leaveAccount} style={styles.profileButton} />
        </>
      ) : (
        <EmptyState
          title="Guest profile"
          message="There is no signed-in account on this device."
          action="Sign in"
          onAction={() => router.push('/login')}
        />
      )}
    </Screen>
  );
}

export function SettingsScreen() {
  const { showCoordinates, setShowCoordinates, showLegalMoves, setShowLegalMoves } = useAppSettings();
  const { session, signOut } = useSession();
  const requestLoginRedirect = useRouteToLoginAfterSignOut();

  async function signOutAndReturn() {
    try {
      await signOut();
    } catch (error) {
      showAlert('Signed out on this device', error?.message || 'The server could not be notified.');
    } finally {
      requestLoginRedirect();
    }
  }

  return (
    <Screen>
      <PageHeader title="Settings" subtitle="Personalize your board and in-game hints." onBack={() => router.replace('/home')} />
      <Panel style={styles.settingsPanel}>
        <ToggleRow
          title="Board coordinates"
          description="Show file and rank labels around the board."
          value={showCoordinates}
          onValueChange={setShowCoordinates}
        />
        <ToggleRow
          title="Legal move hints"
          description="Highlight legal destinations after selecting a piece."
          value={showLegalMoves}
          onValueChange={setShowLegalMoves}
        />
      </Panel>
      <Text style={styles.settingsNote}>Settings apply immediately to the chessboard on this device.</Text>
      {session ? (
        <Button label="Sign out" variant="secondary" onPress={signOutAndReturn} style={styles.profileButton} />
      ) : (
        <Pressable onPress={() => router.push('/login')} style={styles.signInLink}>
          <Text style={styles.signInText}>Sign in to connect your account</Text>
        </Pressable>
      )}
    </Screen>
  );
}

function useRouteToLoginAfterSignOut() {
  const rootNavigationState = useRootNavigationState();
  const [redirectRequested, setRedirectRequested] = useState(false);
  const redirectHandled = useRef(false);

  useEffect(() => {
    if (redirectRequested && rootNavigationState?.key && !redirectHandled.current) {
      redirectHandled.current = true;
      router.replace('/login');
    }
  }, [redirectRequested, rootNavigationState?.key]);

  return () => setRedirectRequested(true);
}

function ProfileDetail({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stateText: {
    color: colors.muted,
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  historyCard: {
    marginBottom: spacing.sm,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyOpponent: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  historyResult: {
    color: colors.accentPressed,
    fontSize: 12,
    fontWeight: '700',
  },
  historyMeta: {
    color: colors.muted,
    fontSize: 11,
    marginTop: spacing.sm,
  },
  profilePanel: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  profileAvatar: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    backgroundColor: colors.accentSurface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  profileAvatarText: {
    color: colors.accentPressed,
    fontSize: 30,
    fontWeight: '700',
  },
  profileName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginTop: spacing.md,
  },
  profileEmail: {
    color: colors.muted,
    fontSize: 13,
    marginTop: spacing.xs,
  },
  infoPanel: {
    marginTop: spacing.md,
  },
  detailRow: {
    paddingVertical: spacing.sm,
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 11,
  },
  detailValue: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  profileButton: {
    marginTop: spacing.lg,
  },
  settingsPanel: {
    paddingHorizontal: spacing.md,
  },
  settingsNote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.md,
  },
  signInLink: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  signInText: {
    color: colors.accentPressed,
    fontSize: 13,
    fontWeight: '600',
  },
});
