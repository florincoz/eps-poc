import type { RevenueCurrencyTotalsInterface } from './revenue-currency-totals.interface';

export interface RevenueOrganizerRowInterface extends RevenueCurrencyTotalsInterface {
  merchantId: string;
  organizerName: string;
}
