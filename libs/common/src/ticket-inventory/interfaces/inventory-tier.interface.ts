export interface InventoryTierInterface {
  id: string;
  name: string;
  capacity: number;
  priceMinor: number;
  currency: string;
  saleStartsAt: Date;
  saleEndsAt: Date;
}
