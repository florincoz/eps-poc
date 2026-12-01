export const count = new Intl.NumberFormat('en').format;
export const compactCount = new Intl.NumberFormat('en', { notation: 'compact' }).format;

export function simulationTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
