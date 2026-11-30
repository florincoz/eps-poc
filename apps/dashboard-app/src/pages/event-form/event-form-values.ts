import type { EventInputInterface } from '../../api/interfaces/event-input.interface';
import type { MerchantEventInterface } from '../../api/interfaces/merchant-event.interface';
import { fromZonedInputValue, toZonedInputValue } from '../../utils/zoned-time';

export const emptyEventFormValues = {
  name: '',
  description: '',
  startsAt: '',
  endsAt: '',
  timeZone: 'Europe/Bucharest',
  venueName: '',
  address: '',
  city: '',
  postalCode: '',
  countryCode: '',
  onlineUrl: '',
  capacity: '',
};

export type EventFormValues = typeof emptyEventFormValues;

export function formValuesFromEvent(event: MerchantEventInterface): EventFormValues {
  return {
    name: event.name,
    description: event.description ?? '',
    startsAt: toZonedInputValue(event.startsAt, event.timeZone),
    endsAt: toZonedInputValue(event.endsAt, event.timeZone),
    timeZone: event.timeZone,
    venueName: event.venueName ?? '',
    address: event.address ?? '',
    city: event.city ?? '',
    postalCode: event.postalCode ?? '',
    countryCode: event.countryCode ?? '',
    onlineUrl: event.onlineUrl ?? '',
    capacity: event.capacity === null ? '' : String(event.capacity),
  };
}

function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function validateEventForm(values: EventFormValues): string | null {
  if (!values.name.trim()) {
    return 'Give your event a name.';
  }
  if (!values.startsAt) {
    return 'Choose when your event starts.';
  }
  if (values.endsAt && values.endsAt <= values.startsAt) {
    return 'The end time must be after the start time.';
  }
  if (values.countryCode.trim() && !/^[a-z]{2}$/i.test(values.countryCode.trim())) {
    return 'Use a two-letter country code, such as RO.';
  }
  if (values.onlineUrl.trim() && !/^https?:\/\/\S+$/i.test(values.onlineUrl.trim())) {
    return 'The online link must start with http:// or https://.';
  }
  if (values.capacity && (!Number.isInteger(Number(values.capacity)) || Number(values.capacity) < 1)) {
    return 'Capacity must be a whole number of at least 1, or empty for an open guest list.';
  }
  return null;
}

export function toEventInput(values: EventFormValues): EventInputInterface {
  return {
    name: values.name.trim(),
    description: optionalText(values.description),
    startsAt: fromZonedInputValue(values.startsAt, values.timeZone),
    endsAt: values.endsAt ? fromZonedInputValue(values.endsAt, values.timeZone) : null,
    timeZone: values.timeZone,
    venueName: optionalText(values.venueName),
    address: optionalText(values.address),
    city: optionalText(values.city),
    postalCode: optionalText(values.postalCode),
    countryCode: optionalText(values.countryCode)?.toUpperCase() ?? null,
    onlineUrl: optionalText(values.onlineUrl),
    capacity: values.capacity ? Number(values.capacity) : null,
  };
}
