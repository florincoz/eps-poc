import type { StoredSessionInterface } from './stored-session.interface';

export interface OfficeSessionValueInterface {
  session: StoredSessionInterface | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  handleProtectedError(error: unknown): boolean;
}
