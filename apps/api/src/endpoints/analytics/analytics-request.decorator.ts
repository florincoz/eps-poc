import { BadRequestException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import type { AnalyticsRequestInterface } from './interfaces/analytics-request.interface';

export const AnalyticsRequest = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AnalyticsRequestInterface => {
    const request = context.switchToHttp().getRequest<Request>();
    const sessionId = request.headers['x-analytics-session'];
    const requestId = request.headers['x-analytics-request-id'];
    if (sessionId !== undefined && !isUUID(sessionId, '4')) {
      throw new BadRequestException('X-Analytics-Session must be a UUID v4');
    }
    if (requestId !== undefined && (!sessionId || !isUUID(requestId, '4'))) {
      throw new BadRequestException('X-Analytics-Request-Id requires a session and a UUID v4');
    }
    return {
      sessionId: (sessionId as string | undefined)?.toLowerCase() ?? randomUUID(),
      requestId: (requestId as string | undefined)?.toLowerCase(),
    };
  },
);
