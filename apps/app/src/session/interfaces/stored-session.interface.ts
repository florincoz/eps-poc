import type { AccountProfileInterface } from '../../api/interfaces/account-profile.interface';

export interface StoredSessionInterface {
  accessToken: string;
  profile: AccountProfileInterface;
}
