import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { windowParameters } from '../analytics-window.utils';
import type { AnalyticsWindowInterface } from '../interfaces/analytics-window.interface';
import { estimateRsvps } from './analytics-forecast-model.utils';
import { forecastComparablesSql, forecastTargetsSql } from './analytics-forecast.sql';
import type { ForecastComparableInterface } from './interfaces/forecast-comparable.interface';
import type { ForecastTargetInterface } from './interfaces/forecast-target.interface';

@Injectable()
export class AnalyticsForecastService {
  async forecasts(
    manager: EntityManager, window: AnalyticsWindowInterface, now: Date, includePastEvent = false,
  ) {
    const targets: ForecastTargetInterface[] = await manager.query(
      forecastTargetsSql, [...windowParameters(window), now, includePastEvent],
    );
    const forecasts = [];
    for (const target of targets) {
      const leadSeconds = (target.startsAt.getTime() - now.getTime()) / 1000;
      let samples: ForecastComparableInterface[] = [];
      if (target.status === 'published' && leadSeconds > 0 && (target.city || target.category)) {
        samples = await manager.query(forecastComparablesSql, [
          now, window.merchantId, target.category, target.city, leadSeconds,
        ]);
      }
      forecasts.push(estimateRsvps(target, now, samples));
    }
    return forecasts;
  }
}
