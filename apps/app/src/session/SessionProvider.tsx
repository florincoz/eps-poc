import { platformName } from '../brand';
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
import {
  changePassword as requestPasswordChange,
  getProfile,
  listAssignedEvents,
  registerCustomer,
  signInCustomer,
  signOutCustomer,
  updateDisplayName,
} from '../api/auth-api';
import type { AuthSessionInterface } from '../api/interfaces/auth-session.interface';
import type { RegistrationRequestInterface } from '../api/interfaces/registration-request.interface';
import { useToast } from '../toasts/ToastProvider';
import { AuthDialog } from './AuthDialog';
import type {
  KnownLikeState,
  SessionContextValueInterface,
} from './interfaces/session-context-value.interface';
import type { SignInRequestInterface } from './interfaces/sign-in-request.interface';
import type { StoredSessionInterface } from './interfaces/stored-session.interface';

const sessionStorageKey = 'eventcore.customer-session';

const SessionContext = createContext<SessionContextValueInterface | null>(null);

function readStoredSession(): StoredSessionInterface | null {
  try {
    const stored = JSON.parse(localStorage.getItem(sessionStorageKey) ?? 'null');
    return stored?.accessToken && stored?.profile ? stored : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSessionInterface | null) {
  if (session) {
    localStorage.setItem(sessionStorageKey, JSON.stringify(session));
  } else {
    localStorage.removeItem(sessionStorageKey);
  }
}

function toStoredSession({ accessToken, profile }: AuthSessionInterface): StoredSessionInterface {
  return { accessToken, profile };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const showToast = useToast();
  const [session, setSessionState] = useState(readStoredSession);
  const [assignedEventIds, setAssignedEventIds] = useState<Set<string> | null>(null);
  const [likeStates, setLikeStates] = useState<Record<string, KnownLikeState>>({});
  const [signInRequest, setSignInRequest] = useState<SignInRequestInterface | null>(null);

  const setSession = useCallback((next: StoredSessionInterface | null) => {
    writeStoredSession(next);
    setSessionState(next);
    if (!next) {
      setAssignedEventIds(null);
      setLikeStates({});
    }
  }, []);

  const accessToken = session?.accessToken ?? null;

  const refreshAssignedEvents = useCallback(async () => {
    if (!accessToken) {
      setAssignedEventIds(null);
      return;
    }
    try {
      const events = await listAssignedEvents(accessToken);
      setAssignedEventIds(new Set(events.map((event) => event.id)));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setSession(null);
      }
    }
  }, [accessToken, setSession]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    let isCurrent = true;
    getProfile(accessToken)
      .then((profile) => {
        if (isCurrent) {
          setSession({ accessToken, profile });
        }
      })
      .catch((error: unknown) => {
        if (isCurrent && error instanceof ApiError && error.status === 401) {
          setSession(null);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, setSession]);

  useEffect(() => {
    void refreshAssignedEvents();
  }, [refreshAssignedEvents]);

  const requestSignIn = useCallback((request: SignInRequestInterface = {}) => {
    setSignInRequest(request);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const authSession = await signInCustomer(email, password);
      setSession(toStoredSession(authSession));
      return authSession.profile;
    },
    [setSession],
  );

  const register = useCallback(
    async (registration: RegistrationRequestInterface) => {
      const authSession = await registerCustomer(registration);
      setSession(toStoredSession(authSession));
      return authSession.profile;
    },
    [setSession],
  );

  const signOut = useCallback(async () => {
    if (accessToken) {
      await signOutCustomer(accessToken).catch(() => undefined);
    }
    setSession(null);
  }, [accessToken, setSession]);

  const handleProtectedError = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) {
        return false;
      }
      setSession(null);
      showToast('Your session ended. Sign in again to continue.', 'info');
      setSignInRequest({ reason: 'Your session ended. Sign in again to continue.' });
      return true;
    },
    [setSession, showToast],
  );

  const saveDisplayName = useCallback(
    async (displayName: string) => {
      if (!accessToken) {
        return;
      }
      const profile = await updateDisplayName(displayName, accessToken);
      setSession({ accessToken, profile });
    },
    [accessToken, setSession],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!session) {
        return;
      }
      await requestPasswordChange(currentPassword, newPassword, session.accessToken);
      try {
        setSession(toStoredSession(await signInCustomer(session.profile.email, newPassword)));
      } catch {
        setSession(null);
        setSignInRequest({ reason: 'Your password changed. Sign in with your new password.' });
      }
    },
    [session, setSession],
  );

  const rememberLikeState = useCallback((eventId: string, state: KnownLikeState) => {
    setLikeStates((current) => ({ ...current, [eventId]: state }));
  }, []);

  const value = useMemo<SessionContextValueInterface>(
    () => ({
      session,
      assignedEventIds,
      likeStates,
      signIn,
      register,
      signOut,
      saveDisplayName,
      changePassword,
      requestSignIn,
      handleProtectedError,
      refreshAssignedEvents,
      rememberLikeState,
    }),
    [
      session,
      assignedEventIds,
      likeStates,
      signIn,
      register,
      signOut,
      saveDisplayName,
      changePassword,
      requestSignIn,
      handleProtectedError,
      refreshAssignedEvents,
      rememberLikeState,
    ],
  );

  return (
    <SessionContext.Provider value={value}>
      {children}
      {signInRequest && (
        <AuthDialog
          request={signInRequest}
          onClose={() => setSignInRequest(null)}
          onSignedIn={(displayName, isNewAccount) => {
            const onSignedIn = signInRequest.onSignedIn;
            setSignInRequest(null);
            showToast(
              isNewAccount ? `Welcome to ${platformName}, ${displayName}.` : `Welcome back, ${displayName}.`,
            );
            onSignedIn?.();
          }}
        />
      )}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValueInterface {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return value;
}
