import { describe, expect, it } from 'vitest';
import { MissionControlEngine } from '../../../../apps/office-api/src/endpoints/mission-control/mission-control/mission-control.engine';
import { MissionControlWaitingRoom } from '../../../../apps/office-api/src/endpoints/mission-control/mission-control/mission-control-waiting-room';
import { MissionControlService } from '../../../../apps/office-api/src/endpoints/mission-control/mission-control/mission-control.service';

describe('festival launch simulation', () => {
  it('draws opening positions and keeps later batches behind the existing line', () => {
    const waitingRoom = new MissionControlWaitingRoom((limit) => Math.floor(limit * 0.4));
    waitingRoom.join(3, 2);
    expect(waitingRoom.admit(2)).toEqual([]);
    waitingRoom.assignOpeningPositions();
    expect(waitingRoom.admit(2)).toEqual([{ id: 5, isBot: false }, { id: 1, isBot: true }]);

    waitingRoom.join(2, 1);
    waitingRoom.assignOpeningPositions();
    expect(waitingRoom.admit(6).map(({ id }) => id)).toEqual([4, 2, 3, 8, 6, 7]);
    expect(waitingRoom.size).toBe(0);
  });

  it('collects arrivals in the opening lottery before admitting any checkouts', () => {
    const simulation = new MissionControlEngine();
    const { openingLotterySeconds, admissionRate } = simulation.snapshot();
    simulation.command('start');
    simulation.command('bots');
    simulation.advance(openingLotterySeconds - 1);
    const collecting = simulation.snapshot();
    expect(collecting.metrics.queue).toBeGreaterThan(0);
    expect(collecting.flow.admitted).toBe(0);
    expect(collecting.metrics.checkouts).toBe(0);

    simulation.advance(1);
    const assigned = simulation.snapshot();
    expect(assigned.flow.admitted).toBe(admissionRate);
    expect(assigned.metrics.queue).toBe(collecting.metrics.queue + assigned.flow.queued - admissionRate);
    expect(assigned.events.some(({ message }) => message.includes('opening lottery assigned queue positions'))).toBe(true);
    simulation.advance(60);
    expect(simulation.snapshot().metrics.botsAdmitted).toBeGreaterThan(0);
  });

  it('admits a full launch at the configured rate without exceeding inventory', () => {
    const simulation = new MissionControlEngine();
    simulation.command('start');

    for (let second = 1; second <= 1_000; second += 1) {
      simulation.advance(1);
      const { flow, inventoryCapacity, admissionRate, checkoutCapacity, metrics } = simulation.snapshot();
      expect(flow.admitted).toBeLessThanOrEqual(admissionRate);
      expect(metrics.checkouts).toBeLessThanOrEqual(checkoutCapacity);
      expect(metrics.sold + metrics.reserved).toBeLessThanOrEqual(inventoryCapacity);
      expect(metrics.reserved).toBeGreaterThanOrEqual(0);
    }

    const { metrics, status, baselineArrivals, inventoryCapacity, history } = simulation.snapshot();
    expect(status).toBe('completed');
    expect(baselineArrivals).toBe(100_000);
    expect(metrics).toMatchObject({
      arrivals: 100_000, queue: 0, checkouts: 0, reserved: 0, uncertainPayments: 0, oversold: 0, sold: inventoryCapacity,
    });
    expect(metrics.paymentFailures).toBeGreaterThan(0);
    expect(metrics.primaryPaymentFailures).toBe(metrics.paymentFailures);
    expect(metrics.backupPaymentFailures).toBe(0);
    expect(metrics.primaryPaymentSuccesses).toBe(metrics.paymentSuccesses);
    expect(metrics.backupPaymentSuccesses).toBe(0);
    expect(history[0]).toMatchObject({ available: inventoryCapacity, reserved: 0, sold: 0, paymentSuccesses: 0, paymentFailures: 0 });
    expect(history.at(-1)).toMatchObject({ available: 0, reserved: 0, sold: inventoryCapacity, paymentSuccesses: metrics.paymentSuccesses });
    for (const sample of history) {
      expect(sample.available + sample.reserved + sample.sold).toBe(inventoryCapacity);
      expect(sample.paymentSuccesses).toBe(sample.primaryPaymentSuccesses + sample.backupPaymentSuccesses);
      expect(sample.paymentFailures).toBe(sample.primaryPaymentFailures + sample.backupPaymentFailures);
      expect(sample.paymentSuccesses).toBeLessThanOrEqual(sample.sold);
      expect(sample.sold).toBeLessThanOrEqual(sample.paymentSuccesses * 2);
    }
    expect(metrics.expiredReservations).toBeGreaterThan(0);
    expect(metrics.duplicateWebhooks).toBeGreaterThan(0);
    expect(metrics.webhooksAccepted).toBe(metrics.paymentSuccesses + metrics.paymentFailures);
  });

  it('filters a bot wave, caps burst traffic and reconciles in-flight payments after failover', () => {
    const simulation = new MissionControlEngine();
    simulation.command('start');
    simulation.advance(20);
    const beforeOutage = simulation.snapshot();
    simulation.command('bots');
    simulation.command('spike');
    simulation.command('outage');
    simulation.advance(15);

    const disrupted = simulation.snapshot();
    expect(disrupted.metrics.botsBlocked).toBeGreaterThan(0);
    expect(disrupted.metrics.rateLimited).toBeGreaterThan(0);
    expect(disrupted.metrics.edgeRps).toBeGreaterThan(disrupted.metrics.apiRps);
    expect(disrupted.metrics.uncertainPayments).toBeGreaterThan(0);
    expect(disrupted.metrics.backupPayments).toBeGreaterThan(0);
    expect(disrupted.metrics.primaryPaymentFailures).toBe(beforeOutage.metrics.primaryPaymentFailures);
    expect(disrupted.metrics.backupPaymentFailures).toBeGreaterThan(0);
    expect(disrupted.metrics.primaryPaymentSuccesses).toBe(beforeOutage.metrics.primaryPaymentSuccesses);
    expect(disrupted.metrics.backupPaymentSuccesses).toBeGreaterThan(0);
    expect(disrupted.history.at(-1)).toMatchObject({
      second: disrupted.elapsedSeconds, queue: disrupted.metrics.queue, available: disrupted.metrics.available,
      queueEntriesPerSecond: disrupted.flow.queued, checkoutAdmissionsPerSecond: disrupted.flow.admitted,
      uncertainPayments: disrupted.metrics.uncertainPayments, backupPaymentSuccesses: disrupted.metrics.backupPaymentSuccesses,
    });
    expect(disrupted.flow.primaryPayments).toBe(0);
    expect(disrupted.flow.backupPayments).toBeGreaterThan(0);

    simulation.command('pause');
    simulation.advance(60);
    expect(simulation.snapshot().elapsedSeconds).toBe(disrupted.elapsedSeconds);
    expect(simulation.snapshot().incidents).toEqual(disrupted.incidents);
    simulation.command('start');
    simulation.advance(50);

    const recovered = simulation.snapshot();
    expect(recovered.incidents).toEqual({});
    expect(recovered.metrics.reconciledPayments).toBeGreaterThan(disrupted.metrics.reconciledPayments);
    expect(recovered.flow.primaryPayments).toBeGreaterThan(0);
    expect(recovered.flow.backupPayments).toBe(0);
    const { primaryPaymentFailures, backupPaymentFailures, paymentFailures } = recovered.metrics;
    expect(primaryPaymentFailures).toBeGreaterThan(disrupted.metrics.primaryPaymentFailures);
    expect(paymentFailures).toBe(primaryPaymentFailures + backupPaymentFailures);
    expect(recovered.history.at(-1)).toMatchObject({ primaryPaymentFailures, backupPaymentFailures });
    expect(recovered.events.filter(({ level }) => level === 'incident')).toHaveLength(3);
    expect(recovered.events.some(({ level, message }) => level === 'recovery' && message.includes('Processor A recovered'))).toBe(true);
  });

  it('resets the clock, metrics and incident state together', () => {
    const simulation = new MissionControlService();
    const initial = simulation.snapshot();
    simulation.command('start');
    expect(simulation.command('outage').incidents.outage).toBeGreaterThan(0);
    simulation.command('pause');
    expect(simulation.command('bots').queuedIncidents).toEqual(['bots']);
    expect(simulation.command('reset')).toEqual(initial);
  });

  it('queues an incident during a pause and starts its full duration on resume', () => {
    const simulation = new MissionControlEngine();
    simulation.command('start');
    simulation.advance(20);
    simulation.command('pause');
    const paused = simulation.snapshot();

    simulation.command('outage');
    simulation.command('outage');
    simulation.advance(60);
    expect(simulation.snapshot()).toEqual({ ...paused, queuedIncidents: ['outage'] });

    simulation.command('start');
    expect(simulation.snapshot()).toMatchObject({
      status: 'running', queuedIncidents: [], incidents: { outage: paused.elapsedSeconds + 46 },
    });
    simulation.advance(1);
    expect(simulation.snapshot().flow.primaryPayments).toBe(0);
    expect(simulation.snapshot().flow.backupPayments).toBeGreaterThan(0);
    simulation.advance(44);
    expect(simulation.snapshot().incidents.outage).toBeDefined();
    simulation.advance(1);
    expect(simulation.snapshot().incidents).toEqual({});
    expect(simulation.snapshot().flow.primaryPayments).toBeGreaterThan(0);
  });
});
