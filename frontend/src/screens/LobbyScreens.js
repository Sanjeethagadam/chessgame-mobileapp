import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Choice, InlineError, PageHeader, Panel, Screen, SectionTitle, TextField } from '../components/ui';
import { colors, spacing } from '../constants/theme';
import { useSession } from '../context/AppContext';
import { createRoom, joinRoom } from '../services/roomService';

export function ComputerModeScreen() {
  const [difficulty, setDifficulty] = useState('medium');
  const [color, setColor] = useState('white');

  function startGame() {
    router.push({
      pathname: '/game',
      params: { mode: 'computer', difficulty, color },
    });
  }

  return (
    <Screen>
      <PageHeader
        title="Computer mode"
        subtitle="Choose your side and how challenging the opponent should be."
        onBack={() => router.replace('/home')}
      />
      <Panel style={styles.settingPanel}>
        <SectionTitle title="Difficulty" />
        <View style={styles.choiceRow}>
          {['easy', 'medium', 'hard'].map((level) => (
            <Choice
              key={level}
              label={level.charAt(0).toUpperCase() + level.slice(1)}
              selected={difficulty === level}
              onPress={() => setDifficulty(level)}
            />
          ))}
        </View>
        <Text style={styles.hint}>
          Difficulty adjusts the local chess engine’s search depth.
        </Text>
      </Panel>

      <Panel style={styles.settingPanel}>
        <SectionTitle title="Play as" />
        <View style={styles.choiceRow}>
          {[
            { value: 'white', label: 'White' },
            { value: 'black', label: 'Black' },
          ].map((option) => (
            <Choice
              key={option.value}
              label={option.label}
              selected={color === option.value}
              onPress={() => setColor(option.value)}
            />
          ))}
        </View>
      </Panel>

      <View style={styles.engineNote}>
        <Text style={styles.engineGlyph}>♞</Text>
        <View style={styles.engineCopy}>
          <Text style={styles.engineTitle}>Local chess engine</Text>
          <Text style={styles.engineDescription}>
            Moves are validated on-device. No account or network connection is required.
          </Text>
        </View>
      </View>

      <Button label="Start game" onPress={startGame} style={styles.bottomButton} />
    </Screen>
  );
}

export function MultiplayerScreen() {
  return (
    <Screen>
      <PageHeader
        title="Play online"
        subtitle="Create a room for a friend or join one with a room code."
        onBack={() => router.replace('/home')}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/create-room')}
        style={({ pressed }) => [styles.onlineCard, pressed && styles.pressed]}
      >
        <View style={styles.onlineIcon}>
          <Text style={styles.onlineGlyph}>＋</Text>
        </View>
        <View style={styles.onlineCopy}>
          <Text style={styles.onlineTitle}>Create a room</Text>
          <Text style={styles.onlineDescription}>Get a unique code to share with your opponent.</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/join-room')}
        style={({ pressed }) => [styles.onlineCard, pressed && styles.pressed]}
      >
        <View style={[styles.onlineIcon, styles.joinIcon]}>
          <Text style={styles.onlineGlyph}>⌕</Text>
        </View>
        <View style={styles.onlineCopy}>
          <Text style={styles.onlineTitle}>Join a room</Text>
          <Text style={styles.onlineDescription}>Enter the code your friend shared with you.</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>

      <Panel style={styles.serviceNote}>
        <Text style={styles.serviceTitle}>Online service status</Text>
        <Text style={styles.serviceDescription}>
          The server validates every move, syncs both boards, and saves completed games to your account.
        </Text>
      </Panel>
    </Screen>
  );
}

export function CreateRoomScreen() {
  const { session } = useSession();
  const [timeControl, setTimeControl] = useState('10+0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    if (!session?.token) {
      setError('Sign in before creating an online room.');
      return;
    }
    setLoading(true);
    try {
      const response = await createRoom({ timeControl }, session?.token);
      const code = response?.roomCode;
      if (!code) throw new Error('The server did not return a room code.');

      router.replace({
        pathname: '/game',
        params: { mode: 'multiplayer', roomCode: String(code) },
      });
    } catch (requestError) {
      setError(requestError.message || 'The room could not be created.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <PageHeader
        title="Create a room"
        subtitle="Choose a time control. The server will provide a shareable code."
        onBack={() => router.replace('/multiplayer')}
      />
      <Panel>
        <SectionTitle title="Time control" />
        <View style={styles.timeChoices}>
          {[
            { value: '5+0', label: '5 min', detail: 'Rapid' },
            { value: '10+0', label: '10 min', detail: 'Classic' },
            { value: '15+10', label: '15 + 10', detail: 'Long game' },
          ].map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: timeControl === option.value }}
              onPress={() => setTimeControl(option.value)}
              style={[styles.timeChoice, timeControl === option.value && styles.timeChoiceSelected]}
            >
              <Text style={[styles.timeLabel, timeControl === option.value && styles.timeLabelSelected]}>
                {option.label}
              </Text>
              <Text style={styles.timeDetail}>{option.detail}</Text>
            </Pressable>
          ))}
        </View>
      </Panel>
      <InlineError>{error}</InlineError>
      <Text style={styles.roomNote}>
        The room will not be created unless the server successfully responds.
      </Text>
      <Button label="Create room" onPress={submit} loading={loading} style={styles.bottomButton} />
    </Screen>
  );
}

export function JoinRoomScreen() {
  const { session } = useSession();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    if (!session?.token) {
      setError('Sign in before joining an online room.');
      return;
    }
    if (code.trim().length !== 6) {
      setError('Enter the six-character room code shared by the host.');
      return;
    }

    setLoading(true);
    try {
      const response = await joinRoom(code.trim(), session?.token);
      router.replace({
        pathname: '/game',
        params: { mode: 'multiplayer', roomCode: response.roomCode || code.trim() },
      });
    } catch (requestError) {
      setError(requestError.message || 'Could not join that room.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen keyboard>
      <PageHeader
        title="Join a room"
        subtitle="Enter the room code exactly as it was shared."
        onBack={() => router.replace('/multiplayer')}
      />
      <TextField
        label="Room code"
        value={code}
        onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
        placeholder="e.g. A7K2Q9"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={6}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <InlineError>{error}</InlineError>
      <Text style={styles.roomNote}>
        The code is verified by the server; the app will not join a room locally.
      </Text>
      <Button label="Join room" onPress={submit} loading={loading} style={styles.bottomButton} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  settingPanel: {
    marginBottom: spacing.md,
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  hint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.md,
  },
  engineNote: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.accentSurface,
    marginTop: spacing.sm,
  },
  engineGlyph: {
    color: colors.accentPressed,
    fontSize: 30,
    marginRight: spacing.md,
  },
  engineCopy: {
    flex: 1,
  },
  engineTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  engineDescription: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  bottomButton: {
    marginTop: spacing.lg,
  },
  onlineCard: {
    minHeight: 100,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  onlineIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#26356a',
    marginRight: spacing.md,
  },
  joinIcon: {
    backgroundColor: '#26345a',
  },
  onlineGlyph: {
    color: colors.accentPressed,
    fontSize: 27,
  },
  onlineCopy: {
    flex: 1,
  },
  onlineTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  onlineDescription: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
  },
  arrow: {
    color: colors.muted,
    fontSize: 27,
    marginLeft: spacing.xs,
  },
  pressed: {
    opacity: 0.78,
  },
  serviceNote: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
  },
  serviceTitle: {
    color: colors.accentPressed,
    fontSize: 13,
    fontWeight: '700',
  },
  serviceDescription: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  timeChoices: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  timeChoice: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  timeChoiceSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSurface,
  },
  timeLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  timeLabelSelected: {
    color: colors.accentPressed,
  },
  timeDetail: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
  },
  roomNote: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.md,
  },
});
