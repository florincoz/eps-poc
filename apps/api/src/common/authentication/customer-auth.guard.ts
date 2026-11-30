import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { AuthSessionService } from './auth-session/auth-session.service';
import type { AuthenticatedRequestInterface } from './interfaces/authenticated-request.interface';

@Injectable()
export class CustomerAuthGuard implements CanActivate {
  constructor(private readonly sessions: AuthSessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequestInterface>();
    request.customer = await this.sessions.authenticate(request.headers.authorization);
    return true;
  }
}
