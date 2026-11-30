import { platformName } from '../brand';
import { useEffect, useMemo, useState } from 'react';
import { describeError } from '../api/api-client';
import { listPublishedEvents } from '../api/events-api';
import type { EventSummaryInterface } from '../api/interfaces/event-summary.interface';
import { CoverImage } from '../components/CoverImage';
import { CheckIcon, RefreshIcon, SearchIcon } from '../components/Icons';
import { formatShortSchedule, hasEnded } from '../utils/event-dates';
import { describePlace } from '../utils/event-location';

export function EventPicker({
  selectedEventId,
  onSelect,
  preselectedEventName,
}: {
  selectedEventId: string;
  onSelect: (eventId: string) => void;
  preselectedEventName?: string;
}) {
  const [events, setEvents] = useState<EventSummaryInterface[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    listPublishedEvents({ limit: 100, offset: 0, signal: controller.signal })
      .then(setEvents)
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) {
          setError(describeError(loadError));
        }
      });
    return () => controller.abort();
  }, [attempt]);

  const visibleEvents = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const list = (events ?? []).filter((event) => event.id === selectedEventId || !hasEnded(event));
    if (!needle) {
      return list;
    }
    return list.filter((event) =>
      [event.name, event.city, event.venueName].some((value) =>
        value?.toLowerCase().includes(needle),
      ),
    );
  }, [events, filter, selectedEventId]);

  const preselectedIsMissing =
    Boolean(selectedEventId && preselectedEventName) &&
    events !== null &&
    !events.some((event) => event.id === selectedEventId);

  return (
    <fieldset className="event-picker">
      <legend className="field__label">Your first event</legend>
      <p className="field__hint event-picker__hint">
        Every {platformName} account starts with an event. We will add you to its guest list.
      </p>

      {events && events.length > 6 && (
        <label className="event-picker__filter">
          <SearchIcon />
          <input
            className="input input--bare"
            placeholder="Filter by name or city"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Filter events"
          />
        </label>
      )}

      <div className="event-picker__list" role="radiogroup" aria-label="Your first event">
        {error && (
          <div className="inline-state inline-state--error">
            <span>{error}</span>
            <button type="button" className="button button--ghost button--small" onClick={() => setAttempt((count) => count + 1)}>
              <RefreshIcon /> Retry
            </button>
          </div>
        )}
        {!error && events === null &&
          [0, 1, 2].map((row) => <div key={row} className="event-picker__skeleton skeleton" />)}
        {!error && events?.length === 0 && (
          <div className="inline-state">
            No events are published yet. Registration opens when the first one goes live.
          </div>
        )}
        {preselectedIsMissing && (
          <EventPickerOption
            isSelected
            name={preselectedEventName ?? 'Selected event'}
            meta="Selected from the event page"
            onSelect={() => onSelect(selectedEventId)}
          />
        )}
        {visibleEvents.map((event) => (
          <EventPickerOption
            key={event.id}
            isSelected={event.id === selectedEventId}
            name={event.name}
            meta={`${formatShortSchedule(event)} · ${describePlace(event)}`}
            onSelect={() => onSelect(event.id)}
            event={event}
          />
        ))}
        {events && events.length > 0 && visibleEvents.length === 0 && !preselectedIsMissing && (
          <div className="inline-state">
            {filter.trim() ? `No events match “${filter}”.` : 'There are no upcoming events to join yet.'}
          </div>
        )}
      </div>
    </fieldset>
  );
}

function EventPickerOption({
  isSelected,
  name,
  meta,
  onSelect,
  event,
}: {
  isSelected: boolean;
  name: string;
  meta: string;
  onSelect: () => void;
  event?: EventSummaryInterface;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      aria-label={`${name}, ${meta}`}
      className={`event-picker__option ${isSelected ? 'is-selected' : ''}`}
      onClick={onSelect}
    >
      <CoverImage
        className="event-picker__thumb"
        image={event?.coverImage}
        seed={event?.id ?? name}
        name={name}
      />
      <span className="event-picker__text">
        <span className="event-picker__name">{name}</span>
        <span className="event-picker__meta">{meta}</span>
      </span>
      <span className="event-picker__check" aria-hidden="true">
        {isSelected && <CheckIcon />}
      </span>
    </button>
  );
}
