import type { EventInputInterface } from './event-input.interface';

export interface EventDraftInterface extends Partial<{
  [Field in keyof EventInputInterface]: NonNullable<EventInputInterface[Field]>;
}> {}
