export function toProviderDocument(document: string): string {
  return Array.from(document).slice(0, 2000).join('');
}
