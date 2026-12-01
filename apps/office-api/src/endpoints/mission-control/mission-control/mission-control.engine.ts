import type {
  MissionControlCommand, MissionControlIncident, MissionControlLogInterface, MissionControlMetricsInterface,
  MissionControlSampleInterface, MissionControlSnapshotInterface, MissionControlStatus,
} from '@eps-nibiru/common';
import type { SimulatedCheckoutInterface } from './interfaces/simulated-checkout.interface';
import { MissionControlWaitingRoom } from './mission-control-waiting-room';

const arrivalWindowSeconds = 600;
const arrivalTarget = 100_000;
const inventoryCapacity = 30_000;
const admissionRate = 125;
const checkoutCapacity = 2_500;
const openingLotterySeconds = 10;
const edgeRateLimit = 500;
const botSourceCount = 6;
const requestsPerBotSource = 150;
const fingerprintMatchesPerSource = 141;
const botSourceRateLimit = 2;
const speed = 10;
const historyLimit = 240;

const incidents = {
  bots: { duration: 40, source: 'CDN / WAF', started: 'Bot wave detected. Fingerprint and per-source limits are active.', ended: 'Bot wave cleared.' },
  outage: { duration: 45, source: 'Payments', started: 'Processor A is offline. New payments are routing to Processor B.', ended: 'Processor A recovered. Primary routing and status lookups resumed.' },
  spike: { duration: 45, source: 'Waiting room', started: 'Traffic spike started. Waiting room admission remains capped.', ended: 'Additional spike traffic cleared.' },
} satisfies Record<MissionControlIncident, { duration: number; source: string; started: string; ended: string }>;

const emptyFlow = { queued: 0, admitted: 0, reserved: 0, orders: 0, databaseWrites: 0, primaryPayments: 0, backupPayments: 0 };

export class MissionControlEngine {
  private status: MissionControlStatus = 'ready';
  private second = 0;
  private baselineArrivals = 0;
  private activeIncidents: MissionControlSnapshotInterface['incidents'] = {};
  private readonly queuedIncidents = new Set<MissionControlIncident>();
  private flow = { ...emptyFlow };
  private metrics: Omit<MissionControlMetricsInterface, 'available' | 'paymentSuccesses' | 'paymentFailures'> = {
    arrivals: 0, queue: 0, checkouts: 0, reserved: 0, sold: 0,
    primaryPaymentSuccesses: 0, primaryPaymentFailures: 0, backupPaymentSuccesses: 0, backupPaymentFailures: 0,
    edgeRps: 0, apiRps: 0, latencyP95Ms: 0, oversold: 0, expiredReservations: 0, botsBlocked: 0, botsAdmitted: 0,
    rateLimited: 0, uncertainPayments: 0, reconciledPayments: 0, backupPayments: 0, webhooksAccepted: 0, duplicateWebhooks: 0,
  };
  private readonly waitingRoom = new MissionControlWaitingRoom();
  private readonly holds = new Map<number, SimulatedCheckoutInterface>();
  private readonly webhookReceipts = new Set<string>();
  private readonly history: MissionControlSampleInterface[] = [];
  private readonly events: MissionControlLogInterface[] = [];
  private eventId = 0;
  private randomSeed = 42;

  constructor() {
    this.sample();
    this.log('system', 'Simulation', 'Festival launch is ready to start.');
  }

  command(command: Exclude<MissionControlCommand, 'reset'>): void {
    if (command === 'start') {
      if (this.status === 'ready' || this.status === 'paused') {
        this.log('system', 'Simulation', this.status === 'ready' ? 'Festival ticket launch started.' : 'Simulation resumed.');
        this.status = 'running';
        for (const incident of this.queuedIncidents) this.startIncident(incident);
        this.queuedIncidents.clear();
      }
      return;
    }
    if (command === 'pause') {
      if (this.status === 'running') {
        this.status = 'paused';
        this.log('system', 'Simulation', 'Simulation paused.');
      }
      return;
    }
    if (this.activeIncidents[command]) return;
    if (this.status === 'paused') this.queuedIncidents.add(command);
    if (this.status === 'running') this.startIncident(command);
  }

  advance(seconds = speed): void {
    for (let index = 0; index < seconds && this.status === 'running'; index += 1) this.tick();
  }

  snapshot(): MissionControlSnapshotInterface {
    return {
      status: this.status, elapsedSeconds: this.second, arrivalWindowSeconds, arrivalTarget, baselineArrivals: this.baselineArrivals,
      inventoryCapacity, admissionRate, checkoutCapacity, openingLotterySeconds, speed, incidents: { ...this.activeIncidents },
      queuedIncidents: [...this.queuedIncidents],
      metrics: this.currentMetrics(),
      flow: { ...this.flow }, history: [...this.history], events: [...this.events],
    };
  }

  private get availableTickets(): number {
    return inventoryCapacity - this.metrics.sold - this.metrics.reserved;
  }

  private currentMetrics(): MissionControlMetricsInterface {
    const { primaryPaymentSuccesses, backupPaymentSuccesses, primaryPaymentFailures, backupPaymentFailures } = this.metrics;
    return {
      ...this.metrics,
      available: this.availableTickets,
      paymentSuccesses: primaryPaymentSuccesses + backupPaymentSuccesses,
      paymentFailures: primaryPaymentFailures + backupPaymentFailures,
    };
  }

  private startIncident(type: MissionControlIncident): void {
    const incident = incidents[type];
    this.activeIncidents[type] = this.second + incident.duration + 1;
    this.log('incident', incident.source, incident.started);
  }

  private tick(): void {
    this.second += 1;
    this.flow = { ...emptyFlow };
    const restoredPrimary = this.activeIncidents.outage === this.second;
    for (const type of Object.keys(this.activeIncidents) as MissionControlIncident[]) {
      if (this.activeIncidents[type] === this.second) {
        delete this.activeIncidents[type];
        this.log('recovery', incidents[type].source, incidents[type].ended);
      }
    }

    const before = { ...this.metrics };
    this.acceptTraffic();
    if (this.second === 1) this.log('system', 'Waiting room', 'Arrivals are joining the opening lottery.');
    if (this.second === openingLotterySeconds) {
      this.waitingRoom.assignOpeningPositions();
      this.log('system', 'Waiting room', 'The opening lottery assigned queue positions. Checkout admission started.');
    }
    for (const checkout of this.holds.values()) this.advanceCheckout(checkout);
    this.admitCheckouts();
    this.updateMetrics();

    if (this.second > openingLotterySeconds && before.queue === 0 && this.metrics.queue > 0) {
      this.log('system', 'Waiting room', 'Admission cap reached. Arrivals are waiting for a checkout slot.');
    } else if (before.queue > 0 && this.metrics.queue === 0) {
      this.log('recovery', 'Waiting room', 'Waiting room queue cleared.');
    }
    if (before.rateLimited === 0 && this.metrics.rateLimited > 0) {
      this.log('system', 'CDN / WAF', 'Rate limits are shedding excess requests before they reach the waiting room.');
    }
    if (before.sold < inventoryCapacity && this.metrics.sold === inventoryCapacity) {
      this.log('system', 'Inventory', 'Festival tickets sold out.');
    }
    if (before.uncertainPayments === 0 && this.metrics.uncertainPayments > 0 && this.activeIncidents.outage) {
      this.log('system', 'Payments', 'In-flight payments with unknown results are held for reconciliation with their original provider.');
    }
    const reconciled = this.metrics.reconciledPayments - before.reconciledPayments;
    if (reconciled && (restoredPrimary || before.reconciledPayments === 0)) {
      this.log('recovery', 'Payments', `Reconciled ${reconciled} payment${reconciled === 1 ? '' : 's'} with the original provider.`);
    }
    if (this.second === arrivalWindowSeconds) this.log('system', 'Simulation', 'The 100,000 scheduled visitors have arrived.');

    if (this.second % 5 === 0) this.sample();
    const completed = this.second >= arrivalWindowSeconds && !this.metrics.queue && !this.holds.size &&
      Object.keys(this.activeIncidents).length === 0;
    if (completed) {
      this.status = 'completed';
      this.log('system', 'Simulation', 'Launch complete. The queue is clear and all payment outcomes are final.');
      if (this.second % 5 !== 0) this.sample();
    }
  }

  private acceptTraffic(): void {
    const progress = Math.min(this.second / arrivalWindowSeconds, 1);
    const total = Math.floor(arrivalTarget * (2 * progress - progress * progress));
    const visitors = total - this.baselineArrivals + (this.activeIncidents.spike ? 260 : 0);
    this.baselineArrivals = total;

    const activeBotSources = this.activeIncidents.bots ? botSourceCount : 0;
    const botRequests = activeBotSources * requestsPerBotSource;
    const detected = activeBotSources * fingerprintMatchesPerSource;
    const limitedBots = activeBotSources * (requestsPerBotSource - fingerprintMatchesPerSource - botSourceRateLimit);
    const botEntries = botRequests - detected - limitedBots;
    const edgeDemand = visitors + botEntries;
    const limitedEdge = Math.max(0, edgeDemand - edgeRateLimit);

    this.flow.queued = edgeDemand - limitedEdge;
    const queuedBots = Math.min(botEntries, this.flow.queued);
    this.waitingRoom.join(this.flow.queued - queuedBots, queuedBots);
    this.metrics.edgeRps = visitors + botRequests;
    this.metrics.arrivals += visitors;
    this.metrics.botsBlocked += botRequests - queuedBots;
    this.metrics.rateLimited += limitedBots + limitedEdge;
  }

  private admitCheckouts(): void {
    const admitted = this.waitingRoom.admit(Math.min(admissionRate, checkoutCapacity - this.holds.size));
    this.metrics.queue = this.waitingRoom.size;
    this.flow.admitted = admitted.length;
    this.metrics.botsAdmitted += admitted.filter(({ isBot }) => isBot).length;
    for (const { id } of admitted) {
      const available = this.availableTickets;
      if (available === 0) break;
      const quantity = Math.min(available, this.random() < 0.30 ? 2 : 1);
      const expiresAt = this.second + 40;
      const dueAt = this.random() < 0.13 ? expiresAt : this.second + 3 + Math.floor(this.random() * 15);
      // Availability, reservation and inventory totals change within the same simulation step.
      this.holds.set(id, { id, quantity, expiresAt, dueAt, state: 'holding' });
      this.metrics.reserved += quantity;
      this.flow.reserved += 1;
    }
  }

  private advanceCheckout(checkout: SimulatedCheckoutInterface): void {
    if (checkout.dueAt > this.second) return;
    if (checkout.state === 'holding') {
      if (checkout.expiresAt <= this.second) {
        this.release(checkout);
        this.metrics.expiredReservations += 1;
        if (this.metrics.expiredReservations === 1) {
          this.log('system', 'Inventory', 'Expired reservations are returning tickets to available inventory.');
        }
        return;
      }
      checkout.state = 'authorizing';
      checkout.dueAt = this.second + 2;
      checkout.provider = this.activeIncidents.outage ? 'backup' : 'primary';
      checkout.outcome = this.random() < 0.045 ? 'failed' : 'succeeded';
      if (checkout.provider === 'backup') {
        this.flow.backupPayments += 1;
        this.metrics.backupPayments += 1;
      } else {
        this.flow.primaryPayments += 1;
      }
      return;
    }

    const outage = checkout.provider === 'primary' ? this.activeIncidents.outage : undefined;
    if (checkout.state === 'authorizing' && (outage || checkout.id % 41 === 0)) {
      checkout.state = 'reconciling';
      checkout.dueAt = outage ?? this.second + 5;
      this.metrics.uncertainPayments += 1;
      if (!outage && this.metrics.reconciledPayments === 0 && this.metrics.uncertainPayments === 1) {
        this.log('system', 'Payments', 'A missing callback will be verified through the original provider.');
      }
      return;
    }
    if (outage) {
      checkout.dueAt = outage;
      return;
    }
    if (checkout.state === 'reconciling') {
      this.metrics.uncertainPayments -= 1;
      this.metrics.reconciledPayments += 1;
    }
    this.deliverWebhook(checkout);
    if (checkout.id % 19 === 0) this.deliverWebhook(checkout);
  }

  private deliverWebhook(checkout: SimulatedCheckoutInterface): void {
    const key = `${checkout.provider}:${checkout.id}`;
    if (this.webhookReceipts.has(key)) {
      this.metrics.duplicateWebhooks += 1;
      if (this.metrics.duplicateWebhooks === 1) {
        this.log('system', 'Webhooks', 'Duplicate delivery suppressed by its provider idempotency key.');
      }
      return;
    }
    this.webhookReceipts.add(key);
    this.metrics.webhooksAccepted += 1;
    this.release(checkout);
    if (checkout.outcome === 'succeeded') {
      this.metrics.sold += checkout.quantity;
      if (checkout.provider === 'backup') this.metrics.backupPaymentSuccesses += 1;
      else this.metrics.primaryPaymentSuccesses += 1;
      this.flow.orders += 1;
    } else if (checkout.provider === 'backup') {
      this.metrics.backupPaymentFailures += 1;
    } else {
      this.metrics.primaryPaymentFailures += 1;
    }
  }

  private release(checkout: SimulatedCheckoutInterface): void {
    this.holds.delete(checkout.id);
    this.metrics.reserved -= checkout.quantity;
    this.flow.databaseWrites += 1;
  }

  private updateMetrics(): void {
    this.flow.databaseWrites += this.flow.reserved;
    this.metrics.checkouts = this.holds.size;
    this.metrics.apiRps = this.flow.admitted + this.flow.primaryPayments + this.flow.backupPayments + this.flow.orders;
    this.metrics.latencyP95Ms = this.metrics.apiRps === 0 ? 0 : Math.round(30 +
      this.metrics.apiRps * 0.25 + this.flow.databaseWrites * 0.12 + (this.activeIncidents.outage ? 35 : 0));
    this.metrics.oversold = Math.max(0, this.metrics.sold - inventoryCapacity);
  }

  private sample(): void {
    const {
      edgeRps, apiRps, queue, available, reserved, sold, paymentSuccesses, paymentFailures, uncertainPayments,
      primaryPaymentSuccesses, primaryPaymentFailures, backupPaymentSuccesses, backupPaymentFailures,
    } = this.currentMetrics();
    this.history.push({
      second: this.second, edgeRps, apiRps, queue, available, reserved, sold, paymentSuccesses, paymentFailures, uncertainPayments,
      primaryPaymentSuccesses, primaryPaymentFailures, backupPaymentSuccesses, backupPaymentFailures,
      queueEntriesPerSecond: this.flow.queued, checkoutAdmissionsPerSecond: this.flow.admitted,
    });
    if (this.history.length > historyLimit) this.history.shift();
  }

  private random(): number {
    this.randomSeed = (Math.imul(this.randomSeed, 1_664_525) + 1_013_904_223) >>> 0;
    return this.randomSeed / 2 ** 32;
  }

  private log(level: MissionControlLogInterface['level'], source: string, message: string): void {
    this.events.unshift({ id: ++this.eventId, second: this.second, level, source, message });
    if (this.events.length > 100) this.events.pop();
  }
}
