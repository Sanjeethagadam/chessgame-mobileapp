import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'chessmate.session';

export async function saveStoredSession(session) {
  if (!session?.token || !session?.user) {
    throw new Error('Cannot store an invalid sign-in session.');
  }
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function loadStoredSession() {
  const storedValue = await SecureStore.getItemAsync(SESSION_KEY);
  if (!storedValue) return null;

  let session;
  try {
    session = JSON.parse(storedValue);
  } catch {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    throw new Error('Stored sign-in data was invalid and has been cleared.');
  }
  if (!session?.token || !session?.user) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    throw new Error('Stored sign-in data was incomplete and has been cleared.');
  }
  return session;
}

export function clearStoredSession() {
  return SecureStore.deleteItemAsync(SESSION_KEY);
}
