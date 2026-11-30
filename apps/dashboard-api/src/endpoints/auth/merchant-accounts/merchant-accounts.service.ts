import {
  accountProfile,
  hashPassword,
  isDatabaseError,
  verifyPassword,
  type LoginDto,
  type SessionAccountInterface,
} from '@eps-nibiru/common';
import { MerchantRepository } from '@eps-nibiru/eps-db';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { MerchantSessionService } from '../../../common/authentication/merchant-session/merchant-session.service';
import type { RegisterMerchantDto } from '../dtos/register-merchant.dto';

@Injectable()
export class MerchantAccountsService {
  constructor(
    private readonly merchants: MerchantRepository,
    private readonly sessions: MerchantSessionService,
  ) {}

  async register(input: RegisterMerchantDto) {
    this.sessions.assertConfigured();
    const passwordHash = await hashPassword(input.password);
    const merchant = await this.merchants
      .create({
        email: input.email,
        displayName: input.displayName,
        passwordHash,
      })
      .catch((error: unknown) => {
        if (isDatabaseError(error, '23505')) {
          throw new ConflictException('A merchant account already uses that email address');
        }
        throw error;
      });
    return { ...this.sessions.issue(merchant), profile: accountProfile(merchant) };
  }

  async login(input: LoginDto) {
    this.sessions.assertConfigured();
    const merchant = await this.merchants.findForLogin(input.email);
    const succeeded = await verifyPassword(input.password, merchant?.passwordHash);
    if (!merchant || !succeeded) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { ...this.sessions.issue(merchant), profile: accountProfile(merchant) };
  }

  async updateProfile(merchant: SessionAccountInterface, displayName: string) {
    if (
      !(await this.merchants.updateDisplayName(merchant.id, merchant.sessionVersion, displayName))
    ) {
      throw new UnauthorizedException('Invalid or expired session');
    }
    const updated = await this.merchants.findActiveById(merchant.id);
    if (!updated || updated.sessionVersion !== merchant.sessionVersion) {
      throw new UnauthorizedException('Invalid or expired session');
    }
    return accountProfile(updated);
  }

  logout(merchant: SessionAccountInterface): Promise<void> {
    return this.merchants.revokeSessions(merchant.id, merchant.sessionVersion);
  }
}
