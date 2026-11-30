import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequestInterface } from './interfaces/authenticated-request.interface';

export const CurrentCustomer = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequestInterface>().customer,
);
