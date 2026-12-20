import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as authService from '../services/authService';
import { disconnectMultiplayerSocket } from '../services/multiplayerSocket';
import { setUnauthorizedHandler } from '../services/apiClient';
import { clearStoredSession, loadStoredSession, saveStoredSession } from '../services/sessionStorage';

const SessionContext = createContext(null);
const SettingsContext = createContext(null);

export function AppProviders({ children }) {
  const [session, setSession] = useState(null);
  const [sessionError, setSessionError] = useState('');
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const sessionRef = useRef(null);
  const [showCoordinates, setShowCoordinates] = useState(true);
  const [showLegalMoves, setShowLegalMoves] = useState(true);

  useEffect(() => {
    let active = true;
    setUnauthorizedHandler((token) => {
      if (sessionRef.current?.token !== token) return;
      sessionRef.current = null;
      setSession(null);
      disconnectMultiplayerSocket();
      clearStoredSession().catch((error) => {
        setSessionError(error.message || 'Expired sign-in data could not be cleared.');
      });
    });

    async function restoreSession() {
      try {
        const storedSession = await loadStoredSession();
        if (!active || !storedSession) return;

        sessionRef.current = storedSession;
        setSession(storedSession);
        try {
          const user = await authService.getProfile(storedSession.token);
          if (!active || sessionRef.current?.token !== storedSession.token) return;
          const refreshedSession = { ...storedSession, user };
          await saveStoredSession(refreshedSession);
          if (active) {
            sessionRef.current = refreshedSession;
            setSession(refreshedSession);
          }
        } catch (error) {
          if (active && error.status !== 401) setSessionError(error.message);
        }
      } catch (error) {
        if (active) setSessionError(error.message || 'Saved sign-in could not be restored.');
      } finally {
        if (active) setIsRestoringSession(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
      setUnauthorizedHandler(null);
    };
  }, []);

  const sessionValue = useMemo(() => ({
    session,
    sessionError,
    isRestoringSession,
    clearSessionError: () => setSessionError(''),
    signIn: async (credentials) => {
      const nextSession = await authService.login(credentials);
      await saveStoredSession(nextSession);
      sessionRef.current = nextSession;
      setSession(nextSession);
      setSessionError('');
      return nextSession;
    },
    signUp: async (details) => {
      const nextSession = await authService.register(details);
      await saveStoredSession(nextSession);
      sessionRef.current = nextSession;
      setSession(nextSession);
      setSessionError('');
      return nextSession;
    },
    signOut: async () => {
      const token = sessionRef.current?.token;
      sessionRef.current = null;
      setSession(null);
      disconnectMultiplayerSocket();
      await clearStoredSession();
      setSessionError('');
      if (token) await authService.logout(token);
    },
  }), [session, sessionError, isRestoringSession]);

  const settingsValue = useMemo(() => ({
    showCoordinates,
    setShowCoordinates,
    showLegalMoves,
    setShowLegalMoves,
  }), [showCoordinates, showLegalMoves]);

  return (
    <SessionContext.Provider value={sessionValue}>
      <SettingsContext.Provider value={settingsValue}>
        {children}
      </SettingsContext.Provider>
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside AppProviders.');
  return context;
}

export function useAppSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useAppSettings must be used inside AppProviders.');
  return context;
}
