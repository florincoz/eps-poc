import { describe, expect, it } from 'vitest';
import { merchantEvent } from '../../test-support/merchant-event-fixture';
import { emptyEventFormValues, formValuesFromEvent, toEventInput, validateEventForm, type EventFormValues } from './event-form-values';

function formValues(overrides: Partial<EventFormValues> = {}): EventFormValues {
  return { ...emptyEventFormValues, name: 'Jazz in the Attic', startsAt: '2026-12-05T21:00', ...overrides };
}

describe('event form values', () => {
  it('fills the form in the event’s own time zone', () => {
    const values = formValuesFromEvent(merchantEvent({ capacity: null, render3dUrl: 'https://renders.example.test/hall' }));
    expect(values.startsAt).toBe('2026-12-05T21:00');
    expect(values.endsAt).toBe('2026-12-05T23:30');
    expect(values.capacity).toBe('');
    expect(values.render3dOption).toBe('link');
  });

  it('accepts a complete form', () => {
    expect(validateEventForm(formValues({ endsAt: '2026-12-05T23:00', countryCode: 'ro', capacity: '40' }))).toBeNull();
  });

  it.each([
    [{ name: '  ' }, 'Give your event a name.'],
    [{ startsAt: '' }, 'Choose when your event starts.'],
    [{ endsAt: '2026-12-05T20:00' }, 'The end time must be after the start time.'],
    [{ countryCode: 'ROU' }, 'Use a two-letter country code, such as RO.'],
    [{ onlineUrl: 'zoom.us/j/1' }, 'The online link must start with http:// or https://.'],
    [{ render3dOption: 'link', render3dUrl: 'renders/hall' }, 'Enter a link to your 3D render starting with http:// or https://.'],
    [{ capacity: '0' }, 'Capacity must be a whole number of at least 1, or empty for an open guest list.'],
    [{ capacity: '12.5' }, 'Capacity must be a whole number of at least 1, or empty for an open guest list.'],
  ])('rejects %o', (overrides, message) => {
    expect(validateEventForm(formValues(overrides))).toBe(message);
  });

  it('builds the API payload: trimmed, nullable, UTC times and an upper-case country', () => {
    const input = toEventInput(
      formValues({ description: '  ', venueName: ' Mansarda Club ', countryCode: 'ro', capacity: '40', endsAt: '' }),
    );
    expect(input).toMatchObject({
      name: 'Jazz in the Attic',
      description: null,
      startsAt: '2026-12-05T19:00:00.000Z',
      endsAt: null,
      venueName: 'Mansarda Club',
      countryCode: 'RO',
      capacity: 40,
      render3dUrl: null,
      render3dQuoteRequested: false,
    });
  });

  it('sends only the chosen 3D render option', () => {
    const quote = toEventInput(formValues({ render3dOption: 'quote', render3dUrl: 'https://old.example.test', render3dQuoteBrief: 'Main stage' }));
    expect(quote).toMatchObject({ render3dUrl: null, render3dQuoteRequested: true, render3dQuoteBrief: 'Main stage' });
  });
});
