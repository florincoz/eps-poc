import type { SessionAccountInterface } from './interfaces/session-account.interface';

export function accountProfile(account: SessionAccountInterface) {
  const { id, displayName, email, createdAt, updatedAt } = account;
  return { id, displayName, email, createdAt, updatedAt };
}
