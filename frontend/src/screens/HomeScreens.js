import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BrandMark, Button, PageHeader, Panel, Screen, SectionTitle } from '../components/ui';
import { colors, spacing } from '../constants/theme';
import { useSession } from '../context/AppContext';

export function SplashScreen() {
  return (
    <Screen contentStyle={styles.splash}>
      <View style={styles.splashBrand}>
        <BrandMark tagline="Make every move count." />
      </View>
      <View style={styles.splashActions}>
        <Button label="Get started" onPress={() => router.push('/login')} />
        <Button
          label="Explore as guest"
          variant="secondary"
          onPress={() => router.replace('/home')}
          style={styles.splashSecondary}
        />
        <Text style={styles.splashNote}>Play against the computer or challenge a friend online.</Text>
      </View>
    </Screen>
  );
}

export function HomeScreen() {
  const { session } = useSession();
  const playerName = session?.user?.name || 'Guest player';

  return (
    <Screen>
      <PageHeader
        title={`Good to see you${session?.user?.name ? `, ${session.user.name}` : ''}`}
        subtitle="Ready for your next move?"
        right={(
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.push('/profile')}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{playerName.slice(0, 1).toUpperCase()}</Text>
          </Pressable>
        )}
      />

      <Panel style={styles.welcomePanel}>
        <View style={styles.welcomeCopy}>
          <Text style={styles.eyebrow}>YOUR CHESS SPACE</Text>
          <Text style={styles.welcomeTitle}>Think ahead.{'\n'}Play your way.</Text>
          <Text style={styles.welcomeBody}>
            Start a local match or explore the online room options.
          </Text>
        </View>
        <Text style={styles.welcomePiece}>♞</Text>
      </Panel>

      <SectionTitle title="Choose your game" />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/computer')}
        style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
      >
        <View style={[styles.modeIcon, styles.computerIcon]}>
          <Text style={styles.modeGlyph}>♟</Text>
        </View>
        <View style={styles.modeCopy}>
          <Text style={styles.modeTitle}>Computer mode</Text>
          <Text style={styles.modeDescription}>Play a local game with a built-in opponent</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/learn')}
        style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
      >
        <View style={[styles.modeIcon, styles.learnIcon]}>
          <Text style={styles.modeGlyph}>♘</Text>
        </View>
        <View style={styles.modeCopy}>
          <Text style={styles.modeTitle}>Learn chess</Text>
          <Text style={styles.modeDescription}>Explore the pieces and how they move</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/multiplayer')}
        style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
      >
        <View style={[styles.modeIcon, styles.onlineIcon]}>
          <Text style={styles.modeGlyph}>⌁</Text>
        </View>
        <View style={styles.modeCopy}>
          <Text style={styles.modeTitle}>Online multiplayer</Text>
          <Text style={styles.modeDescription}>Create or join a room with a code</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <SectionTitle title="Your space" />
      <View style={styles.quickLinks}>
        <QuickLink label="Game history" mark="↺" onPress={() => router.push('/history')} />
        <QuickLink label="Settings" mark="⚙" onPress={() => router.push('/settings')} />
      </View>

      {!session ? (
        <Pressable onPress={() => router.push('/login')} style={styles.signInPrompt}>
          <Text style={styles.signInPromptText}>Sign in to connect your account and game history</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ) : null}
      <Text style={styles.guestNote}>
        {session ? 'Your account session is active on this device.' : 'Browsing as a guest. No account has been created.'}
      </Text>
    </Screen>
  );
}

function QuickLink({ label, mark, onPress }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quickLink, pressed && styles.pressed]}>
      <Text style={styles.quickMark}>{mark}</Text>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  splash: {
    justifyContent: 'space-between',
    paddingTop: 72,
    paddingBottom: spacing.xl,
  },
  splashBrand: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashActions: {
    gap: spacing.sm,
  },
  splashSecondary: {
    marginTop: spacing.xs,
  },
  splashNote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  avatar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarText: {
    color: colors.accentPressed,
    fontSize: 16,
    fontWeight: '800',
  },
  welcomePanel: {
    minHeight: 172,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: spacing.xl,
    backgroundColor: colors.accentSurface,
  },
  welcomeCopy: {
    flex: 1,
  },
  eyebrow: {
    color: colors.accentPressed,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  welcomeTitle: {
    color: colors.text,
    fontSize: 25,
    fontWeight: '800',
    lineHeight: 30,
    marginTop: spacing.sm,
  },
  welcomeBody: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  welcomePiece: {
    color: '#869dfc',
    fontSize: 96,
    marginLeft: -4,
    marginRight: -8,
  },
  modeCard: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeIcon: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    marginRight: spacing.md,
  },
  computerIcon: {
    backgroundColor: '#26356a',
  },
  onlineIcon: {
    backgroundColor: '#26345a',
  },
  learnIcon: {
    backgroundColor: '#2b315c',
  },
  modeGlyph: {
    color: colors.accentPressed,
    fontSize: 28,
  },
  modeCopy: {
    flex: 1,
  },
  modeTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  modeDescription: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  chevron: {
    color: colors.muted,
    fontSize: 26,
    marginLeft: spacing.xs,
  },
  pressed: {
    opacity: 0.78,
  },
  quickLinks: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickLink: {
    flex: 1,
    minHeight: 82,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  quickMark: {
    color: colors.accentPressed,
    fontSize: 21,
    marginBottom: 5,
  },
  quickLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  signInPrompt: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.accentSurface,
  },
  signInPromptText: {
    flex: 1,
    color: colors.accentPressed,
    fontSize: 12,
    lineHeight: 18,
  },
  guestNote: {
    color: colors.muted,
    fontSize: 10,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
