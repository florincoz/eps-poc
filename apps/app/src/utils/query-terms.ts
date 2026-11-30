import type { EventInterface } from '../api/interfaces/event.interface';

const stopWords = new Set(
  `a an and any are around as at be but by can do for from get go going have i i'm in into is it
  its just like look looking me my near need of on or our out over place places so some something
  somewhere that the their them then there these thing things this to up want we what where which
  who with would you your yours im id ill lets let let's find show give some more less very really
  please kind sort type maybe also than about`.split(/\s+/),
);

export function splitQueryWords(query: string): string[] {
  return query.split(/(\s+|[,.;:!?()"/]+)/).filter((part) => part.length > 0);
}

export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]/g, '');
}

export function isMeaningfulWord(word: string): boolean {
  const normalized = normalizeWord(word);
  return normalized.length >= 3 && !stopWords.has(normalized);
}

function wordStem(word: string): string {
  const normalized = normalizeWord(word);
  return normalized.length > 5 ? normalized.slice(0, normalized.length - 2) : normalized;
}

export function eventSearchText(event: EventInterface): string {
  return [event.name, event.description, event.venueName, event.address, event.city]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function meaningfulQueryTerms(query: string): string[] {
  const terms = splitQueryWords(query)
    .flatMap((part) => part.split('-'))
    .filter(isMeaningfulWord)
    .map(normalizeWord);
  return [...new Set(terms)];
}

export function termAppearsInText(term: string, text: string): boolean {
  return text.includes(wordStem(term));
}

export function findLiteralMatches(event: EventInterface, terms: string[]): string[] {
  const text = eventSearchText(event);
  return terms.filter((term) => termAppearsInText(term, text));
}
