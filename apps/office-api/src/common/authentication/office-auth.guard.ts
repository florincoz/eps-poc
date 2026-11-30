import { PermissionRepository } from '@eps-nibiru/eps-db';
import {
  applyDecorators,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequestInterface } from './interfaces/authenticated-request.interface';
import { OfficeSessionService } from './office-session/office-session.service';

const officePermissionKey = 'office-permission';

@Injectable()
export class OfficeAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: OfficeSessionService,
    private readonly permissions: PermissionRepository,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequestInterface>();
    const user = await this.sessions.authenticate(request.headers.authorization);
    const permission = this.reflector.get<string>(officePermissionKey, context.getHandler());
    if (permission && !(await this.permissions.hasPermission(user.id, permission))) {
      throw new ForbiddenException('You do not have permission to do this');
    }
    request.officeUser = user;
    return true;
  }
}

export function RequireOfficePermission(permission: string) {
  return applyDecorators(SetMetadata(officePermissionKey, permission), UseGuards(OfficeAuthGuard));
}
