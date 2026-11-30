import {
  CustomerLoginHistoryRepository,
  CustomerRepository,
  EventRepository,
} from '@eps-nibiru/eps-db';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  accountProfile,
  hashPassword,
  isDatabaseError,
  verifyPassword,
  type SessionAccountInterface,
} from '@eps-nibiru/common';
import { AuthSessionService } from '../../../common/authentication/auth-session/auth-session.service';
import type { ChangePasswordDto } from '../dtos/change-password.dto';
import type { LoginDto } from '@eps-nibiru/common';
import type { RegisterDto } from '../dtos/register.dto';

@Injectable()
export class CustomerAccountsService {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly logins: CustomerLoginHistoryRepository,
    private readonly events: EventRepository,
    private readonly sessions: AuthSessionService,
  ) {}

  async register(input: RegisterDto) {
    this.sessions.assertConfigured();
    const passwordHash = await hashPassword(input.password);
    const customer = await this.customers
      .createForPublishedEvent(
        {
          email: input.email,
          displayName: input.displayName,
          passwordHash,
        },
        input.eventId,
      )
      .catch((error: unknown) => {
        if (isDatabaseError(error, '23505')) {
          throw new ConflictException('An account already uses that email address');
        }
        throw error;
      });
    if (!customer) {
      throw new NotFoundException('Event not found');
    }
    return { ...this.sessions.issue(customer), profile: accountProfile(customer) };
  }

  async login(input: LoginDto, ipAddress?: string) {
    this.sessions.assertConfigured();
    const customer = await this.customers.findForLogin(input.email);
    const succeeded = await verifyPassword(input.password, customer?.passwordHash);
    await this.logins.recordAttempt(customer?.id ?? null, {
      email: input.email,
      succeeded,
      ipAddress,
    });
    if (!customer || !succeeded) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { ...this.sessions.issue(customer), profile: accountProfile(customer) };
  }

  profile(customer: SessionAccountInterface) {
    return accountProfile(customer);
  }

  async updateProfile(customer: SessionAccountInterface, displayName: string) {
    if (
      !(await this.customers.updateDisplayName(customer.id, customer.sessionVersion, displayName))
    ) {
      throw new UnauthorizedException('Invalid or expired session');
    }
    const updated = await this.customers.findActiveById(customer.id);
    if (!updated || updated.sessionVersion !== customer.sessionVersion) {
      throw new UnauthorizedException('Invalid or expired session');
    }
    return accountProfile(updated);
  }

  listEvents(customerId: string, limit: number, offset: number) {
    return this.events.listPublishedForCustomer(customerId, limit, offset);
  }

  async changePassword(customer: SessionAccountInterface, input: ChangePasswordDto): Promise<void> {
    const account = await this.customers.findForPasswordChange(
      customer.id,
      customer.sessionVersion,
    );
    if (!(await verifyPassword(input.currentPassword, account?.passwordHash))) {
      throw new UnauthorizedException('Invalid current password');
    }
    const hash = await hashPassword(input.newPassword);
    if (!(await this.customers.setPassword(customer.id, hash, customer.sessionVersion))) {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }

  async logout(customer: SessionAccountInterface): Promise<void> {
    await this.customers.revokeSessions(customer.id, customer.sessionVersion);
  }
}
