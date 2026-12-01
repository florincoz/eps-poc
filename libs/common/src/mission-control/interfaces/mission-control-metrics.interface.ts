export interface MissionControlMetricsInterface {
  arrivals: number;
  queue: number;
  checkouts: number;
  reserved: number;
  sold: number;
  paymentSuccesses: number;
  paymentFailures: number;
  primaryPaymentFailures: number;
  backupPaymentFailures: number;
  edgeRps: number;
  apiRps: number;
  latencyP95Ms: number;
  oversold: number;
  expiredReservations: number;
  botsBlocked: number;
  botsAdmitted: number;
  rateLimited: number;
  uncertainPayments: number;
  reconciledPayments: number;
  backupPayments: number;
  webhooksAccepted: number;
  duplicateWebhooks: number;
}
