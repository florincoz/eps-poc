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
import type { AuthSessionInterface } from '../api/interfaces/auth-session.interface';
import {
  getMerchantProfile,
  registerMerchant,
  signInMerchant,
  signOutMerchant,
  updateMerchantDisplayName,
} from '../api/merchant-api';
import { useToast } from '../toasts/ToastProvider';
import type { MerchantSessionValueInterface } from './interfaces/merchant-session-value.interface';
import type { StoredSessionInterface } from './interfaces/stored-session.interface';

const sessionStorageKey = 'eventcore.merchant-session';

const MerchantSessionContext = createContext<MerchantSessionValueInterface | null>(null);

function readStoredSession(): StoredSessionInterface | null {
  try {
    const stored = JSON.parse(localStorage.getItem(sessionStorageKey) ?? 'null');
    return stored?.accessToken && stored?.profile ? stored : null;
  } catch {
    return null;
  }
}

function toStoredSession({ accessToken, profile }: AuthSessionInterface): StoredSessionInterface {
  return { accessToken, profile };
}

export function MerchantSessionProvider({ children }: { children: ReactNode }) {
  const showToast = useToast();
  const [session, setSessionState] = useState(readStoredSession);

  const setSession = useCallback((next: StoredSessionInterface | null) => {
    if (next) {
      localStorage.setItem(sessionStorageKey, JSON.stringify(next));
    } else {
      localStorage.removeItem(sessionStorageKey);
    }
    setSessionState(next);
  }, []);

  const accessToken = session?.accessToken ?? null;

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    let isCurrent = true;
    getMerchantProfile(accessToken)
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
      setSession(toStoredSession(await signInMerchant(email, password)));
    },
    [setSession],
  );

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      setSession(toStoredSession(await registerMerchant(email, password, displayName)));
    },
    [setSession],
  );

  const signOut = useCallback(async () => {
    if (accessToken) {
      await signOutMerchant(accessToken).catch(() => undefined);
    }
    setSession(null);
  }, [accessToken, setSession]);

  const saveDisplayName = useCallback(
    async (displayName: string) => {
      if (!accessToken) {
        return;
      }
      setSession({ accessToken, profile: await updateMerchantDisplayName(displayName, accessToken) });
    },
    [accessToken, setSession],
  );

  const handleProtectedError = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) {
        return false;
      }
      setSession(null);
      showToast('Your session ended. Sign in again to continue.', 'info');
      return true;
    },
    [setSession, showToast],
  );

  const value = useMemo(
    () => ({ session, signIn, register, signOut, saveDisplayName, handleProtectedError }),
    [session, signIn, register, signOut, saveDisplayName, handleProtectedError],
  );

  return <MerchantSessionContext.Provider value={value}>{children}</MerchantSessionContext.Provider>;
}

export function useMerchantSession(): MerchantSessionValueInterface {
  const value = useContext(MerchantSessionContext);
  if (!value) {
    throw new Error('useMerchantSession must be used inside MerchantSessionProvider');
  }
  return value;
}
