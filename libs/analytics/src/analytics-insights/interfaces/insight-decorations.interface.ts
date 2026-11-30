export interface InsightDecorationsInterface {
  groups: { label: string; terms: number[] }[];
  actions: { id: string; recommendation: string }[];
}
