import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '../api/api-client';
import { getOfficeProfile, signInOfficeUser, signOutOfficeUser } from '../api/office-api';
import { useToast } from '../toasts/ToastProvider';
import type { OfficeSessionValueInterface } from './interfaces/office-session-value.interface';
import type { StoredSessionInterface } from './interfaces/stored-session.interface';

const sessionStorageKey = 'eventcore.office-session';

const OfficeSessionContext = createContext<OfficeSessionValueInterface | null>(null);

function readStoredSession(): StoredSessionInterface | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(sessionStorageKey) ?? 'null');
    return stored?.accessToken && stored?.profile ? stored : null;
  } catch {
    return null;
  }
}

export function OfficeSessionProvider({ children }: { children: ReactNode }) {
  const showToast = useToast();
  const [session, setSessionState] = useState(readStoredSession);

  const setSession = useCallback((next: StoredSessionInterface | null) => {
    if (next) {
      sessionStorage.setItem(sessionStorageKey, JSON.stringify(next));
    } else {
      sessionStorage.removeItem(sessionStorageKey);
    }
    setSessionState(next);
  }, []);

  const accessToken = session?.accessToken ?? null;

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    let isCurrent = true;
    getOfficeProfile(accessToken)
      .then((profile) => isCurrent && setSession({ accessToken, profile }))
      .catch((error: unknown) => {
        if (isCurrent && error instanceof ApiError && error.status === 401) {
          setSession(null);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, setSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { accessToken: token, profile } = await signInOfficeUser(email, password);
      setSession({ accessToken: token, profile });
    },
    [setSession],
  );

  const signOut = useCallback(async () => {
    if (accessToken) {
      await signOutOfficeUser(accessToken).catch(() => undefined);
    }
    setSession(null);
  }, [accessToken, setSession]);

  const handleProtectedError = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) {
        return false;
      }
      setSession(null);
      showToast('Your office session ended. Sign in again to continue.', 'info');
      return true;
    },
    [setSession, showToast],
  );

  const value = useMemo(
    () => ({ session, signIn, signOut, handleProtectedError }),
    [session, signIn, signOut, handleProtectedError],
  );

  return <OfficeSessionContext.Provider value={value}>{children}</OfficeSessionContext.Provider>;
}

export function useOfficeSession(): OfficeSessionValueInterface {
  const value = useContext(OfficeSessionContext);
  if (!value) {
    throw new Error('useOfficeSession must be used inside OfficeSessionProvider');
  }
  return value;
}
