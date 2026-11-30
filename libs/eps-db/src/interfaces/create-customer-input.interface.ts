import type { CreateAccountInputInterface } from './create-account-input.interface';

export interface CreateCustomerInputInterface extends CreateAccountInputInterface {
  eventIds: readonly string[];
  actorUserId?: string;
}
