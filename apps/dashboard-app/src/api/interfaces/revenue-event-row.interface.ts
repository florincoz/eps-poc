import type { RevenueCurrencyTotalsInterface } from './revenue-currency-totals.interface';

export interface RevenueEventRowInterface extends RevenueCurrencyTotalsInterface {
  eventId: string;
  eventName: string;
  merchantId: string;
}
