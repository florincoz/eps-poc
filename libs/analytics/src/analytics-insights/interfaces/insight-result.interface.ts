import type { InsightDecorationsInterface } from './insight-decorations.interface';

export interface InsightResultInterface {
  source: 'ai' | 'rules';
  decorations: InsightDecorationsInterface;
}
