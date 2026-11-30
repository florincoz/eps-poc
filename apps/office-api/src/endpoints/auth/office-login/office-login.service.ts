import {
  accountProfile,
  verifyPassword,
  type LoginDto,
  type SessionAccountInterface,
} from '@eps-nibiru/common';
import { UserLoginRepository, UserRepository } from '@eps-nibiru/eps-db';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { OfficeSessionService } from '../../../common/authentication/office-session/office-session.service';

@Injectable()
export class OfficeLoginService {
  constructor(
    private readonly users: UserRepository,
    private readonly logins: UserLoginRepository,
    private readonly sessions: OfficeSessionService,
  ) {}

  async login(input: LoginDto, ipAddress?: string) {
    this.sessions.assertConfigured();
    const user = await this.users.findForLogin(input.email);
    const succeeded = await verifyPassword(input.password, user?.passwordHash);
    await this.logins.recordAttempt(user?.id ?? null, { email: input.email, succeeded, ipAddress });
    if (!user || !succeeded) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { ...this.sessions.issue(user), profile: accountProfile(user) };
  }

  async logout(user: SessionAccountInterface): Promise<void> {
    await this.users.revokeSessions(user.id, user.sessionVersion);
  }
}
