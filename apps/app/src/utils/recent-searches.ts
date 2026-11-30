const recentSearchesKey = 'eventcore.recent-searches';
const maximumRecentSearches = 4;

export function readRecentSearches(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(recentSearchesKey) ?? '[]');
    return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberRecentSearch(query: string): string[] {
  const normalized = query.trim();
  const next = [
    normalized,
    ...readRecentSearches().filter((item) => item.toLowerCase() !== normalized.toLowerCase()),
  ].slice(0, maximumRecentSearches);
  localStorage.setItem(recentSearchesKey, JSON.stringify(next));
  return next;
}

export function forgetRecentSearches() {
  localStorage.removeItem(recentSearchesKey);
}
