const SESSION_KEY = 'chessmate.session';

function getSessionStorage() {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    throw new Error('Browser session storage is unavailable.');
  }
  return window.sessionStorage;
}

export async function saveStoredSession(session) {
  if (!session?.token || !session?.user) {
    throw new Error('Cannot store an invalid sign-in session.');
  }
  getSessionStorage().setItem(SESSION_KEY, JSON.stringify(session));
}

export async function loadStoredSession() {
  const storage = getSessionStorage();
  const storedValue = storage.getItem(SESSION_KEY);
  if (!storedValue) return null;

  let session;
  try {
    session = JSON.parse(storedValue);
  } catch {
    storage.removeItem(SESSION_KEY);
    throw new Error('Stored sign-in data was invalid and has been cleared.');
  }
  if (!session?.token || !session?.user) {
    storage.removeItem(SESSION_KEY);
    throw new Error('Stored sign-in data was incomplete and has been cleared.');
  }
  return session;
}

export async function clearStoredSession() {
  getSessionStorage().removeItem(SESSION_KEY);
}
