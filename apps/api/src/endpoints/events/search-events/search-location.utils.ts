const locationPreposition = /(?:^| )(?<!not )(?<!nu )(?:in|din|la)$/;
const locationConjunction = /(?:^| )(?:and|or|si|sau)$/;

function normalizePlace(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function catalogCityNames(publishedCities: string[]) {
  const names = new Map<string, string[]>();
  const shortNames = new Map<string, Set<string>>();
  const shortenedNames = new Set<string>();

  for (const city of publishedCities) {
    const name = normalizePlace(city);
    if (!name) continue;

    const cities = names.get(name) ?? [];
    cities.push(city);
    names.set(name, cities);

    const shortName = normalizePlace(city.split(/[-‐‑]/, 1)[0]);
    if (shortName && shortName !== name) {
      const fullNames = shortNames.get(shortName) ?? new Set<string>();
      fullNames.add(name);
      shortNames.set(shortName, fullNames);
    }
  }

  for (const [shortName, fullNames] of shortNames) {
    if (fullNames.size !== 1) continue;
    const [fullName] = fullNames;
    const cities = names.get(fullName)!;
    if (!names.has(shortName)) shortenedNames.add(shortName);
    cities.push(...(names.get(shortName) ?? []));
    names.set(shortName, cities);
  }
  return { citiesByName: names, shortenedNames };
}

export function resolveSearchLocation(query: string, publishedCities: string[]) {
  const words = query.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
  const text = words.map(normalizePlace).join(' ');
  const phrase = ` ${text} `;
  const { citiesByName, shortenedNames } = catalogCityNames(publishedCities);
  const names = [...citiesByName.keys()].filter((name) => phrase.includes(` ${name} `))
    .sort((left, right) => right.length - left.length);
  const unscoped = { cities: [], keywordQuery: query };
  if (!names.length) return unscoped;

  const mentions = [...text.matchAll(new RegExp(`(?<!\\S)(?:${names.join('|')})(?!\\S)`, 'g'))]
    .filter((match) => {
      if (!shortenedNames.has(match[0]) || text === match[0]) return true;
      const before = text.slice(0, match.index).trimEnd();
      return locationPreposition.test(before) || locationConjunction.test(before);
    });
  if (new Set(mentions.map(([name]) => citiesByName.get(name))).size !== 1) return unscoped;

  const location = mentions.find((match) =>
    match.index === 0 || locationPreposition.test(text.slice(0, match.index).trimEnd()),
  );
  if (!location) return unscoped;

  const before = text.slice(0, location.index).trimEnd().replace(locationPreposition, '');
  const after = text.slice(0, location.index + location[0].length);
  const beforeCount = before ? before.split(' ').length : 0;
  const keywordQuery = [...words.slice(0, beforeCount), ...words.slice(after.split(' ').length)].join(' ');
  return { cities: citiesByName.get(location[0])!, keywordQuery };
}
