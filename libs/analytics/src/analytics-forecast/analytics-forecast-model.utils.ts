import { dayMs } from '../analytics-window.utils';
import type { ForecastComparableInterface } from './interfaces/forecast-comparable.interface';
import type { ForecastTargetInterface } from './interfaces/forecast-target.interface';

function quantile(values: number[], fraction: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  const index = (sorted.length - 1) * fraction;
  const below = Math.floor(index);
  const above = Math.ceil(index);
  return sorted[below] + (sorted[above] - sorted[below]) * (index - below);
}

function clamp(rsvps: number, capacity: number | null): number {
  return Math.round(Math.max(0, Math.min(rsvps, capacity ?? Infinity)));
}

function paceNet(netRsvps: number, observationDays: number, daysRemaining: number): number {
  return netRsvps * daysRemaining / observationDays;
}

function comparableNet(capacity: number | null, samples: ForecastComparableInterface[]): number[] {
  return samples.map((sample) => {
    const change = sample.finalRsvps - sample.atCutoff;
    return capacity !== null && sample.capacity !== null ? change * capacity / sample.capacity : change;
  });
}

function validateForecast(samples: ForecastComparableInterface[], daysRemaining: number) {
  const errors: { baseline: number; blended: number }[] = [];
  for (const sample of samples) {
    const prior = samples.filter((candidate) => candidate.startsAt < sample.cutoff);
    if (prior.length < 3) {
      continue;
    }
    const observedDays = (sample.cutoff.getTime() - sample.paceFrom.getTime()) / dayMs;
    const pace = paceNet(sample.paceNet, observedDays, daysRemaining);
    const comparable = quantile(comparableNet(sample.capacity, prior), 0.5);
    errors.push({
      baseline: Math.abs(clamp(sample.atCutoff + pace, sample.capacity) - sample.finalRsvps),
      blended: Math.abs(clamp(sample.atCutoff + (pace + comparable) / 2, sample.capacity) - sample.finalRsvps),
    });
  }
  return errors;
}

export function estimateRsvps(
  target: ForecastTargetInterface, now: Date, samples: ForecastComparableInterface[],
) {
  const { eventId, name, startsAt, capacity, city, category, confirmedRsvps, recentNetRsvps } = target;
  const event = { eventId, name, startsAt, capacity, city, category, confirmedRsvps };
  if (target.status !== 'published' || startsAt <= now) {
    return { ...event, status: 'not_upcoming' as const };
  }
  const daysRemaining = (startsAt.getTime() - now.getTime()) / dayMs;
  const observedDays = (now.getTime() - target.observedFrom.getTime()) / dayMs;
  const insufficient = { ...event, status: 'insufficient_history' as const,
    comparableEvents: samples.length, daysOfPace: Number(Math.max(0, observedDays).toFixed(2)) };
  if (observedDays < 2 || samples.length < 5) {
    return insufficient;
  }
  const errors = validateForecast(samples, daysRemaining);
  if (errors.length < 2) {
    return insufficient;
  }
  const baselineError = errors.reduce((sum, error) => sum + error.baseline, 0) / errors.length;
  const blendedError = errors.reduce((sum, error) => sum + error.blended, 0) / errors.length;
  const method = blendedError <= baselineError ? 'blended' : 'baseline';
  const pace = paceNet(recentNetRsvps, observedDays, daysRemaining);
  const changes = comparableNet(capacity, samples);
  const expectedChange = method === 'blended' ? (pace + quantile(changes, 0.5)) / 2 : pace;
  const estimated = clamp(confirmedRsvps + expectedChange, capacity);
  const error = Math.max(1, quantile(errors.map((entry) => entry[method]), 0.8));
  const lower = clamp(confirmedRsvps + Math.min(expectedChange, quantile(changes, 0.2)) - error, capacity);
  const upper = clamp(confirmedRsvps + Math.max(expectedChange, quantile(changes, 0.8)) + error, capacity);
  const capacitySignal = capacity === null ? null : lower >= 0.9 * capacity && estimated >= 0.95 * capacity
    ? 'likely_to_fill'
    : upper < 0.8 * capacity ? 'likely_to_fall_short' : 'uncertain';
  return {
    ...event, status: 'estimated' as const, estimatedRsvps: { lower, estimated, upper },
    capacitySignal, method, comparableEvents: samples.length,
    validation: {
      cutoffs: errors.length,
      baselineMeanAbsoluteError: Number(baselineError.toFixed(2)),
      blendedMeanAbsoluteError: Number(blendedError.toFixed(2)),
    },
  };
}
