import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequestInterface } from './interfaces/authenticated-request.interface';

export const CurrentOfficeUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequestInterface>().officeUser,
);
