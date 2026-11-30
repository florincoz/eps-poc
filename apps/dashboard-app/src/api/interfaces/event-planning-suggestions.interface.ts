import type { ActionCardInterface } from './action-card.interface';

export interface EventPlanningSuggestionsInterface {
  source: 'ai' | 'rules';
  actionCards: ActionCardInterface[];
}
