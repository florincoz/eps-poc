import {
  authenticateBearerSession,
  issueBearerSession,
  requireSessionSecret,
  type SessionAccountInterface,
} from '@eps-nibiru/common';
import { MerchantRepository } from '@eps-nibiru/eps-db';
import { Injectable } from '@nestjs/common';

@Injectable()
export class MerchantSessionService {
  private readonly settings = {
    secretVariable: 'DASHBOARD_SESSION_SECRET',
    issuer: 'eps-dashboard-api',
    audience: 'merchant',
    expiresIn: 7200,
  };

  constructor(private readonly accounts: MerchantRepository) {}

  assertConfigured(): void {
    requireSessionSecret(this.settings.secretVariable);
  }

  issue(account: SessionAccountInterface) {
    return issueBearerSession(account, this.settings);
  }

  authenticate(authorization: string | undefined): Promise<SessionAccountInterface> {
    return authenticateBearerSession(authorization, this.settings, (id) =>
      this.accounts.findActiveById(id),
    );
  }
}
