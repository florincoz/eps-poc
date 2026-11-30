import type { AccountProfileInterface } from './account-profile.interface';

export interface AuthSessionInterface {
  accessToken: string;
  tokenType: string;
  expiresIn: string | number;
  profile: AccountProfileInterface;
}
