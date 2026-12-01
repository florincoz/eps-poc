function normalizePlace(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function resolveSearchLocation(query: string, publishedCities: string[]) {
  const text = normalizePlace(query);
  const phrase = ` ${text} `;
  const locations = new Map<string, string[]>();
  for (const city of publishedCities) {
    const name = normalizePlace(city);
    if (name && phrase.includes(` ${name} `)) {
      const cities = locations.get(name) ?? [];
      cities.push(city);
      locations.set(name, cities);
    }
  }

  if (locations.size !== 1) return { cities: [], cityOnly: false };

  const [[name, cities]] = locations;
  const cityOnly = text === name || new RegExp(`^(?:in|din|la) ${name}$`).test(text);
  const explicit = text.startsWith(`${name} `) ||
    new RegExp(`(?:^| )(?<!not )(?<!nu )(?:in|din|la) ${name}(?: |$)`).test(text);
  return { cities: cityOnly || explicit ? cities : [], cityOnly };
}
