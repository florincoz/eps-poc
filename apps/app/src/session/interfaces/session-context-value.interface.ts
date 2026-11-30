import type { AccountProfileInterface } from '../../api/interfaces/account-profile.interface';
import type { RegistrationRequestInterface } from '../../api/interfaces/registration-request.interface';
import type { SignInRequestInterface } from './sign-in-request.interface';
import type { StoredSessionInterface } from './stored-session.interface';

export type KnownLikeState = 'liked' | 'not-liked';

export interface SessionContextValueInterface {
  session: StoredSessionInterface | null;
  assignedEventIds: Set<string> | null;
  likeStates: Record<string, KnownLikeState>;
  signIn(email: string, password: string): Promise<AccountProfileInterface>;
  register(registration: RegistrationRequestInterface): Promise<AccountProfileInterface>;
  signOut(): Promise<void>;
  saveDisplayName(displayName: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  requestSignIn(request?: SignInRequestInterface): void;
  handleProtectedError(error: unknown): boolean;
  refreshAssignedEvents(): Promise<void>;
  rememberLikeState(eventId: string, state: KnownLikeState): void;
}
