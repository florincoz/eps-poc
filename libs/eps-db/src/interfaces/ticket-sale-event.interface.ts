import type { EventStatusEnum } from '../enums/event-status.enum';

export interface TicketSaleEventInterface {
  status: EventStatusEnum;
  inventoryId: string | null;
}
