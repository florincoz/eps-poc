import { BadRequestException } from '@nestjs/common';
import type { AnalyticsQueryDto } from './dtos/analytics-query.dto';
import type { AnalyticsWindowInterface } from './interfaces/analytics-window.interface';

export const dayMs = 86_400_000;

export function utcDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function analyticsWindow(
  merchantId: string | null, query: AnalyticsQueryDto, eventId?: string,
): AnalyticsWindowInterface {
  if (eventId && query.eventId && eventId.toLowerCase() !== query.eventId.toLowerCase()) {
    throw new BadRequestException('eventId must match the event in the route');
  }
  const to = query.to ?? utcDate(Date.now() + dayMs);
  const from = query.from ?? utcDate(Date.parse(to) - 28 * dayMs);
  const duration = Date.parse(to) - Date.parse(from);
  if (!(duration > 0 && duration <= 180 * dayMs) || from < '1900-01-01' || to > '9999-12-31') {
    throw new BadRequestException('Use a UTC date range of 1 to 180 days starting in 1900 or later');
  }
  return {
    from, to, merchantId, eventId: (eventId ?? query.eventId)?.toLowerCase() ?? null,
    city: query.city?.toLowerCase() ?? null, category: query.category?.toLowerCase() ?? null,
  };
}

export function windowParameters(window: AnalyticsWindowInterface) {
  return [window.from, window.to, window.merchantId, window.eventId, window.city, window.category];
}

export function publicWindow({ from, to, eventId, city, category }: AnalyticsWindowInterface) {
  return { from, to, eventId, city, category };
}
