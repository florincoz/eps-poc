import type { EventDraftInterface } from '../../api/interfaces/event-draft.interface';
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
  category: '',
  postalCode: '',
  countryCode: '',
  onlineUrl: '',
  render3dOption: '',
  render3dUrl: '',
  render3dQuoteBrief: '',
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
    category: event.category ?? '',
    postalCode: event.postalCode ?? '',
    countryCode: event.countryCode ?? '',
    onlineUrl: event.onlineUrl ?? '',
    render3dOption: event.render3dUrl ? 'link' : event.render3dQuoteRequested ? 'quote' : '',
    render3dUrl: event.render3dUrl ?? '',
    render3dQuoteBrief: event.render3dQuoteBrief ?? '',
    capacity: event.capacity === null ? '' : String(event.capacity),
  };
}

export function fillFromEventDraft(
  current: EventFormValues, draft: EventDraftInterface, requestedTimeZone: string, timeZoneWasEdited: boolean,
): EventFormValues {
  const filled = { ...current };
  const textFields = ['name', 'description', 'venueName', 'address', 'city', 'category', 'postalCode', 'countryCode', 'onlineUrl'] as const;
  for (const field of textFields) {
    if (!filled[field].trim() && draft[field]) {
      filled[field] = draft[field];
    }
  }
  if (!filled.capacity && draft.capacity !== undefined) {
    filled.capacity = String(draft.capacity);
  }
  if (!timeZoneWasEdited && !current.startsAt && !current.endsAt && draft.timeZone) {
    filled.timeZone = draft.timeZone;
  }
  const draftTimeZone = draft.timeZone ?? requestedTimeZone;
  const inFormTimeZone = (value: string | undefined) => value && (draftTimeZone === filled.timeZone
    ? value : toZonedInputValue(fromZonedInputValue(value, draftTimeZone), filled.timeZone));
  const startsAt = inFormTimeZone(draft.startsAt);
  const endsAt = inFormTimeZone(draft.endsAt);
  if (!filled.startsAt && startsAt && (!filled.endsAt || startsAt < filled.endsAt)) {
    filled.startsAt = startsAt;
  }
  if (!filled.endsAt && endsAt && (!filled.startsAt || endsAt > filled.startsAt)) {
    filled.endsAt = endsAt;
  }
  if (draft.render3dUrl && (!filled.render3dOption || filled.render3dOption === 'link')) {
    filled.render3dOption = 'link';
    filled.render3dUrl ||= draft.render3dUrl;
  } else if (draft.render3dQuoteRequested && (!filled.render3dOption || filled.render3dOption === 'quote')) {
    filled.render3dOption = 'quote';
    filled.render3dQuoteBrief ||= draft.render3dQuoteBrief ?? '';
  }
  return filled;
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
  if (values.render3dOption === 'link') {
    const renderUrl = values.render3dUrl.trim();
    if (renderUrl !== '/3d/nibiru' && !/^https?:\/\/\S+$/i.test(renderUrl)) {
      return 'Enter a link to your 3D render starting with http:// or https://.';
    }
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
    category: optionalText(values.category),
    postalCode: optionalText(values.postalCode),
    countryCode: optionalText(values.countryCode)?.toUpperCase() ?? null,
    onlineUrl: optionalText(values.onlineUrl),
    render3dUrl: values.render3dOption === 'link' ? optionalText(values.render3dUrl) : null,
    render3dQuoteRequested: values.render3dOption === 'quote',
    render3dQuoteBrief: values.render3dOption === 'quote' ? optionalText(values.render3dQuoteBrief) : null,
    capacity: values.capacity ? Number(values.capacity) : null,
  };
}
