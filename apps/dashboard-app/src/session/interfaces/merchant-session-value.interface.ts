import type { StoredSessionInterface } from './stored-session.interface';

export interface MerchantSessionValueInterface {
  session: StoredSessionInterface | null;
  signIn(email: string, password: string): Promise<void>;
  register(email: string, password: string, displayName: string): Promise<void>;
  signOut(): Promise<void>;
  saveDisplayName(displayName: string): Promise<void>;
  handleProtectedError(error: unknown): boolean;
}
