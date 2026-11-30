import type { InsightDecorationsInterface } from './interfaces/insight-decorations.interface';
import type { InsightDraftInterface } from './interfaces/insight-draft.interface';

function objectWithKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

export function validateDecorations(
  value: unknown, terms: number, drafts: InsightDraftInterface[],
): InsightDecorationsInterface {
  if (!objectWithKeys(value, ['groups', 'actions']) || !Array.isArray(value.groups)
    || !Array.isArray(value.actions) || value.groups.length > Math.min(terms, 8)
    || value.actions.length > drafts.length) {
    throw new Error('Invalid insight response');
  }
  const seenTerms = new Set<number>();
  const groups = value.groups.map((group: unknown) => {
    if (!objectWithKeys(group, ['label', 'terms']) || typeof group.label !== 'string'
      || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} &'-]{0,59}$/u.test(group.label)
      || !Array.isArray(group.terms) || group.terms.length === 0 || group.terms.length > terms) {
      throw new Error('Invalid interest group');
    }
    const members = group.terms.map((index: unknown) => {
      if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= terms
        || seenTerms.has(index)) {
        throw new Error('Invalid interest group member');
      }
      seenTerms.add(index);
      return index;
    });
    return { label: group.label, terms: members };
  });
  const actionIds = new Set(drafts.map((draft) => draft.id));
  const actions = value.actions.map((action: unknown) => {
    if (!objectWithKeys(action, ['id', 'recommendation']) || typeof action.id !== 'string'
      || !actionIds.delete(action.id) || typeof action.recommendation !== 'string') {
      throw new Error('Invalid insight action');
    }
    const recommendation = action.recommendation.trim();
    if (recommendation.length < 10 || recommendation.length > 180
      || /[\p{Cc}<>@]|https?:|www\.|\d/u.test(recommendation)) {
      throw new Error('Invalid recommendation');
    }
    return { id: action.id, recommendation };
  });
  return { groups, actions };
}
