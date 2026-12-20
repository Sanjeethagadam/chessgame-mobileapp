import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, spacing } from '../constants/theme';
import { useSession } from '../context/AppContext';
import {
  BrandMark,
  Button,
  InlineError,
  PageHeader,
  Panel,
  Screen,
  TextField,
} from '../components/ui';

export function LoginScreen() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }

    setLoading(true);
    try {
      await signIn({ email: email.trim(), password });
      router.replace('/home');
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen keyboard contentStyle={styles.authContent}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.authFrame}>
        <BrandMark compact />
        <Panel style={styles.authPanel}>
          <PageHeader
            title="Welcome back"
            subtitle="Sign in to continue your ChessMate journey."
            onBack={() => router.replace('/')}
          />
          <View style={styles.form}>
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              secureToggle
              onSubmitEditing={submit}
            />
            <InlineError>{error}</InlineError>
            <Button label="Sign in" onPress={submit} loading={loading} />
            <View style={styles.authSwitch}>
              <Text style={styles.switchText}>New to ChessMate? </Text>
              <Pressable accessibilityRole="link" onPress={() => router.push('/register')}>
                <Text style={styles.link}>Create account</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="link" onPress={() => router.replace('/home')} style={styles.guestLink}>
              <Text style={styles.switchText}>Explore without signing in</Text>
            </Pressable>
            <Text style={styles.backendNote}>
              Sign-in is sent to your configured backend. No demo credentials are used.
            </Text>
          </View>
        </Panel>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function RegisterScreen() {
  const { signUp } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Complete every field to create your account.');
      return;
    }
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await signUp({ name: name.trim(), email: email.trim(), password });
      router.replace('/home');
    } catch (requestError) {
      setError(requestError.message || 'Unable to create your account right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen keyboard contentStyle={styles.authContent}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.authFrame}>
        <BrandMark compact />
        <Panel style={styles.authPanel}>
          <PageHeader
            title="Create account"
            subtitle="Create your player account and start your ChessMate journey."
            onBack={() => router.replace('/login')}
          />
          <View style={styles.form}>
            <TextField
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              autoComplete="name"
              textContentType="name"
            />
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              secureToggle
            />
            <TextField
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter your password"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              secureToggle
              onSubmitEditing={submit}
            />
            <InlineError>{error}</InlineError>
            <Button label="Create account" onPress={submit} loading={loading} />
            <View style={styles.authSwitch}>
              <Text style={styles.switchText}>Already have an account? </Text>
              <Pressable accessibilityRole="link" onPress={() => router.replace('/login')}>
                <Text style={styles.link}>Sign in</Text>
              </Pressable>
            </View>
            <Text style={styles.backendNote}>
              Your password is stored securely as a hash.
            </Text>
          </View>
        </Panel>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  authContent: {
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  authFrame: {
    flex: 1,
    justifyContent: 'center',
  },
  authPanel: {
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  form: {
    marginTop: 0,
  },
  authSwitch: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  switchText: {
    color: colors.muted,
    fontSize: 13,
  },
  link: {
    color: colors.accentPressed,
    fontSize: 13,
    fontWeight: '700',
  },
  guestLink: {
    alignItems: 'center',
    marginTop: spacing.md,
    padding: spacing.sm,
  },
  backendNote: {
    color: colors.mutedDeep,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
