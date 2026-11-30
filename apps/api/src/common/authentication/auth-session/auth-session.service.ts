import {
  authenticateBearerSession,
  issueBearerSession,
  requireSessionSecret,
  type SessionAccountInterface,
} from '@eps-nibiru/common';
import { CustomerRepository } from '@eps-nibiru/eps-db';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthSessionService {
  private readonly settings = {
    secretVariable: 'API_SESSION_SECRET',
    issuer: 'eps-api',
    audience: 'customer',
    expiresIn: 7200,
  };

  constructor(private readonly customers: CustomerRepository) {}

  assertConfigured(): void {
    requireSessionSecret(this.settings.secretVariable);
  }

  issue(account: SessionAccountInterface) {
    return issueBearerSession(account, this.settings);
  }

  authenticate(authorization: string | undefined): Promise<SessionAccountInterface> {
    return authenticateBearerSession(authorization, this.settings, (id) =>
      this.customers.findActiveById(id),
    );
  }
}
