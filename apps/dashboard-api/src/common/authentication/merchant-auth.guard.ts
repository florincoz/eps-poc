import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequestInterface } from './interfaces/authenticated-request.interface';
import { MerchantSessionService } from './merchant-session/merchant-session.service';

@Injectable()
export class MerchantAuthGuard implements CanActivate {
  constructor(private readonly sessions: MerchantSessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequestInterface>();
    request.merchant = await this.sessions.authenticate(request.headers.authorization);
    return true;
  }
}
