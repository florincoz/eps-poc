import {
  authenticateBearerSession,
  issueBearerSession,
  requireSessionSecret,
  type SessionAccountInterface,
} from '@eps-nibiru/common';
import { UserRepository } from '@eps-nibiru/eps-db';
import { Injectable } from '@nestjs/common';

@Injectable()
export class OfficeSessionService {
  private readonly settings = {
    secretVariable: 'OFFICE_SESSION_SECRET',
    issuer: 'eps-office-api',
    audience: 'office',
    expiresIn: 3600,
  };

  constructor(private readonly accounts: UserRepository) {}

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
