import { useId, useState } from 'react';
import type { MissionControlSnapshotInterface } from '../../../../../libs/common/src/mission-control';
import { count, simulationTime } from './mission-control-format';
import { MissionControlTimelineChart, type TimelineSeries } from './MissionControlTimelineChart';

const waitingSeries: TimelineSeries[] = [{ key: 'queue', label: 'Waiting visitors', color: '#ad9aff', area: true }];
const inventorySeries: TimelineSeries[] = [
  { key: 'available', label: 'Available', color: '#54d9ed' },
  { key: 'reserved', label: 'On hold', color: '#ffc078', dashed: true },
  { key: 'sold', label: 'Sold', color: '#6de5ac' },
];
const paymentSeries: TimelineSeries[] = [
  { key: 'paymentSuccesses', label: 'Successful', color: '#6de5ac' },
  { key: 'paymentFailures', label: 'Failed', color: '#ff9b9b', dashed: true },
];
const processorSeries = [
  {
    title: 'Processor A',
    series: [
      { ...paymentSeries[0], key: 'primaryPaymentSuccesses' },
      { ...paymentSeries[1], key: 'primaryPaymentFailures' },
    ],
  },
  {
    title: 'Processor B',
    series: [
      { ...paymentSeries[0], key: 'backupPaymentSuccesses' },
      { ...paymentSeries[1], key: 'backupPaymentFailures' },
    ],
  },
] satisfies { title: string; series: TimelineSeries[] }[];

export function MissionControlLaunchTimeline({ snapshot }: { snapshot: MissionControlSnapshotInterface }) {
  const { history, inventoryCapacity, openingLotterySeconds } = snapshot;
  const [selectedTime, setSelectedTime] = useState<number>();
  const [hoveredTime, setHoveredTime] = useState<number>();
  const timeControlId = useId();
  const latestIndex = history.length - 1;
  const latest = history[latestIndex];
  const requestedTime = hoveredTime ?? selectedTime;
  const currentIndex = requestedTime === undefined || requestedTime >= latest.second
    ? latestIndex
    : history.findIndex(({ second }) => second >= requestedTime);
  const sample = history[currentIndex];
  const hasLaunchHistory = latest.available !== undefined;
  const providerCeiling = hasLaunchHistory
    ? Math.max(1, latest.primaryPaymentSuccesses, latest.primaryPaymentFailures, latest.backupPaymentSuccesses, latest.backupPaymentFailures)
    : 1;

  function selectTime(second: number | undefined) {
    setHoveredTime(undefined);
    setSelectedTime(second);
  }

  const chartProps = { history, sample, previewTime: setHoveredTime, selectTime };
  const waitingDetails = hasLaunchHistory
    ? `${count(sample.queueEntriesPerSecond)} joined/s · ${count(sample.checkoutAdmissionsPerSecond)} admitted/s`
    : undefined;
  const inventoryDetails = sample.sold === inventoryCapacity
    ? 'All tickets are sold. The waiting room can keep draining after sales finish.'
    : sample.available === 0
      ? 'All remaining tickets are on hold. Released holds return tickets to availability.'
      : 'Available tickets can be reserved. Held tickets are set aside until payment confirms or the hold is released.';

  return (
    <section className="mc-panel mc-launch-timeline" aria-label="Launch timeline">
      <header className="mc-panel__heading">
        <div>
          <h2>Launch timeline</h2>
          <p>Follow visitors from the queue to checkout. Move the time slider to see inventory and payments at the same moment.</p>
        </div>
      </header>
      <div className="mc-timeline-controls">
        <div className="mc-timeline-controls__top">
          <label htmlFor={timeControlId}>Simulated time</label>
          <output htmlFor={timeControlId} aria-live="off">{simulationTime(sample.second)}</output>
          <button type="button" className="button button--ghost" disabled={selectedTime === undefined}
            onClick={() => selectTime(undefined)}>Follow latest</button>
        </div>
        <input id={timeControlId} type="range" min={0} max={Math.max(1, latestIndex)} value={currentIndex}
          aria-valuetext={simulationTime(sample.second)} disabled={latestIndex === 0}
          onChange={(event) => selectTime(history[Number(event.target.value)].second)} />
        <div className="mc-timeline-controls__limits" aria-hidden="true">
          <span>{simulationTime(history[0].second)}</span><span>{simulationTime(latest.second)}</span>
        </div>
      </div>
      {!hasLaunchHistory && <p className="mc-timeline-notice">Start a run on the updated Office API to record inventory and payment history.</p>}
      {latestIndex === 0 && <p className="mc-timeline-notice">Start the simulation to build the timeline.</p>}
      <div className="mc-timeline-rows">
        <MissionControlTimelineChart {...chartProps} title="Visitors in the waiting room" description={waitingDetails} series={waitingSeries} />
        {openingLotterySeconds !== undefined && (
          <p className="mc-timeline-note">The first {openingLotterySeconds} simulated seconds share one random draw. Later groups are shuffled and join behind the existing line.</p>
        )}
        {hasLaunchHistory && (
          <>
            <MissionControlTimelineChart {...chartProps} title="Ticket inventory" ceiling={inventoryCapacity}
              series={inventorySeries} description={inventoryDetails} />
            <MissionControlTimelineChart {...chartProps} title="Payment outcomes" series={paymentSeries}
              description={`${count(sample.uncertainPayments)} reconciling · Confirmed totals since launch. One payment can cover multiple tickets.`} />
            <div className="mc-timeline-processors">
              <div className="mc-timeline-processors__heading">
                <h3>Payment processors</h3>
                <p>Processor B handles new payments while A is offline. Both charts show confirmed totals on the same scale.</p>
              </div>
              <div className="mc-timeline-processors__grid">
                {processorSeries.map(({ title, series }) => (
                  <MissionControlTimelineChart key={title} {...chartProps} title={title} series={series} ceiling={providerCeiling} />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
