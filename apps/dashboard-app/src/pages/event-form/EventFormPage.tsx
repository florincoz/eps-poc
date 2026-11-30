import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import type { EventDraftInterface } from '../../api/interfaces/event-draft.interface';
import type { MerchantEventDetailsInterface } from '../../api/interfaces/merchant-event-details.interface';
import { createMerchantEvent, getMerchantEvent, updateMerchantEvent } from '../../api/merchant-api';
import { CoverThumb } from '../../components/EventVisuals';
import { ArrowLeftIcon, ClockIcon, InfoIcon, PinIcon, WarningIcon } from '../../components/Icons';
import { ErrorState } from '../../components/StateViews';
import { Link, navigateTo } from '../../router/router';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { useToast } from '../../toasts/ToastProvider';
import { availableTimeZones } from '../../utils/zoned-time';
import { EventAutofill } from './EventAutofill';
import { EventPlanningSuggestions } from './EventPlanningSuggestions';
import {
  emptyEventFormValues,
  fillFromEventDraft,
  formValuesFromEvent,
  toEventInput,
  validateEventForm,
  type EventFormValues,
} from './event-form-values';

export function EventFormPage({ eventId }: { eventId?: string }) {
  const { session, handleProtectedError } = useMerchantSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const isEditing = Boolean(eventId);
  const [values, setValues] = useState<EventFormValues>(emptyEventFormValues);
  const [existingEvent, setExistingEvent] = useState<MerchantEventDetailsInterface | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const timeZones = useMemo(availableTimeZones, []);
  const timeZoneWasEdited = useRef(false);

  useEffect(() => {
    if (!eventId) {
      return;
    }
    getMerchantEvent(eventId, accessToken)
      .then((event) => {
        setExistingEvent(event);
        setValues(formValuesFromEvent(event));
      })
      .catch((loadFailure: unknown) => {
        if (!handleProtectedError(loadFailure)) {
          setLoadError(describeError(loadFailure));
        }
      });
  }, [eventId, accessToken, handleProtectedError]);

  function updateField(field: keyof EventFormValues, value: string) {
    if (field === 'timeZone') {
      timeZoneWasEdited.current = true;
    }
    setValues((current) => ({ ...current, [field]: value }));
  }

  function applyDraft(draft: EventDraftInterface, requestedTimeZone: string) {
    const preserveTimeZone = timeZoneWasEdited.current;
    setValues((current) => fillFromEventDraft(current, draft, requestedTimeZone, preserveTimeZone));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const validationError = validateEventForm(values);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      const input = toEventInput(values);
      if (eventId) {
        await updateMerchantEvent(eventId, input, accessToken);
        showToast('Changes saved and sent to office for review.');
        navigateTo(`/events/${eventId}`);
      } else {
        const created = await createMerchantEvent(input, accessToken);
        showToast('Event created and sent for review. Add photos next.');
        navigateTo(`/events/${created.id}`);
      }
    } catch (saveError) {
      if (!handleProtectedError(saveError)) {
        setError(describeError(saveError));
      }
      setIsSaving(false);
    }
  }

  if (loadError) {
    return (
      <div className="page">
        <ErrorState title="We could not load this event" message={loadError} />
      </div>
    );
  }

  if (isEditing && !existingEvent) {
    return (
      <div className="page" aria-busy="true">
        <div className="skeleton" style={{ height: 48, width: '40%', marginBottom: 24 }} />
        <div className="skeleton" style={{ height: 420 }} />
      </div>
    );
  }

  const field = (name: keyof EventFormValues, label: string, props: Record<string, unknown> = {}) => (
    <div className="field">
      <label className="field__label" htmlFor={`event-${name}`}>
        {label}
      </label>
      <input
        id={`event-${name}`}
        className="input"
        value={values[name]}
        onChange={(changeEvent) => updateField(name, changeEvent.target.value)}
        {...props}
      />
    </div>
  );

  return (
    <div className="page">
      <Link to={eventId ? `/events/${eventId}` : '/'} className="back-link">
        <ArrowLeftIcon /> {eventId ? 'Back to event' : 'Back to events'}
      </Link>
      <header className="page__header">
        <div>
          <p className="eyebrow">{isEditing ? 'Edit event' : 'New event'}</p>
          <h1 className="display display--page">
            {isEditing ? (
              <>
                Refine <em>{existingEvent?.name}</em>
              </>
            ) : (
              <>
                Tell guests what <em>makes it special</em>
              </>
            )}
          </h1>
        </div>
      </header>

      <div className="notice">
        <InfoIcon />
        <span>
          {isEditing
            ? 'Saving changes sends this event back to office review. It reappears for guests once approved.'
            : 'New events start in review. Write the description the way a guest would describe it — the guest site’s smart search matches on meaning.'}
        </span>
      </div>

      {!isEditing && (
        <div className="form-layout event-planning">
          <EventAutofill timeZone={values.timeZone} onDraft={applyDraft} />
          <EventPlanningSuggestions />
        </div>
      )}

      <form className="form-layout" onSubmit={handleSubmit}>
        <div className="form-layout__main">
          <section className="form-card">
            <h2 className="panel-title">Basics</h2>
            {field('name', 'Event name', { maxLength: 200, required: true, placeholder: 'Jazz in the Attic' })}
            {field('category', 'Category', { maxLength: 100, placeholder: 'Music' })}
            <div className="field">
              <label className="field__label" htmlFor="event-description">
                Description
              </label>
              <textarea
                id="event-description"
                className="input input--textarea"
                rows={6}
                maxLength={10000}
                value={values.description}
                onChange={(changeEvent) => updateField('description', changeEvent.target.value)}
                placeholder="Mood, audience, what to expect, what makes it different…"
              />
              <p className="field__hint">{values.description.length}/10000 · Guests search by meaning, so describe the vibe and who it is for.</p>
            </div>
          </section>

          <section className="form-card">
            <h2 className="panel-title">When</h2>
            <div className="form-grid">
              {field('startsAt', 'Starts', { type: 'datetime-local', required: true })}
              {field('endsAt', 'Ends (optional)', { type: 'datetime-local', min: values.startsAt || undefined })}
            </div>
            <div className="field">
              <label className="field__label" htmlFor="event-time-zone">
                Time zone
              </label>
              <select id="event-time-zone" className="input" value={values.timeZone} onChange={(changeEvent) => updateField('timeZone', changeEvent.target.value)}>
                {!timeZones.includes(values.timeZone) && <option value={values.timeZone}>{values.timeZone.replace(/_/g, ' ')}</option>}
                {timeZones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="form-card">
            <h2 className="panel-title">Where</h2>
            <div className="form-grid">
              {field('venueName', 'Venue', { maxLength: 200 })}
              {field('city', 'City', { maxLength: 100 })}
            </div>
            {field('address', 'Street address', { maxLength: 300 })}
            <div className="form-grid">
              {field('postalCode', 'Postal code', { maxLength: 32 })}
              {field('countryCode', 'Country code', { maxLength: 2, placeholder: 'RO' })}
            </div>
            {field('onlineUrl', 'Online link (optional)', { type: 'url', maxLength: 2048, placeholder: 'https://' })}
          </section>

          <section className="form-card">
            <h2 className="panel-title">3D experience</h2>
            <div className="field">
              <label className="field__label" htmlFor="event-render-3d-option">3D render</label>
              <select
                id="event-render-3d-option"
                className="input"
                value={values.render3dOption}
                onChange={(changeEvent) => updateField('render3dOption', changeEvent.target.value)}
              >
                <option value="">No 3D render</option>
                <option value="link">Link to a 3D render</option>
                <option value="quote">Request a 3D render quote from EPS</option>
              </select>
            </div>
            {values.render3dOption === 'link' && (
              <>
                {field('render3dUrl', '3D render link', { required: true, maxLength: 2048, placeholder: 'https://', autoComplete: 'url' })}
                <p className="field__hint">Guests can open this link from the event’s See in 3D button.</p>
              </>
            )}
            {values.render3dOption === 'quote' && (
              <div className="field">
                <label className="field__label" htmlFor="event-render-3d-brief">Project brief (optional)</label>
                <textarea
                  id="event-render-3d-brief"
                  className="input input--textarea"
                  rows={4}
                  maxLength={2000}
                  placeholder="Which areas should guests be able to explore?"
                  value={values.render3dQuoteBrief}
                  onChange={(changeEvent) => updateField('render3dQuoteBrief', changeEvent.target.value)}
                />
                <p className="field__hint">The EPS office receives your request and can follow up by email.</p>
              </div>
            )}
          </section>

          <section className="form-card">
            <h2 className="panel-title">Guest list</h2>
            {field('capacity', 'Capacity', { type: 'number', min: 1, step: 1, placeholder: 'Leave empty for an open guest list' })}
            <p className="field__hint">Guests see how many spots are left and get a clear message once it is full.</p>
          </section>

          {error && (
            <p className="form-error" role="alert">
              <WarningIcon /> {error}
            </p>
          )}

          <div className="form-actions">
            <Link to={eventId ? `/events/${eventId}` : '/'} className="button button--quiet">
              Cancel
            </Link>
            <button type="submit" className="button button--primary button--large" disabled={isSaving}>
              {isSaving ? <span className="spinner spinner--dark" /> : isEditing ? 'Save and send for review' : 'Create event'}
            </button>
          </div>
        </div>

        <aside className="form-layout__preview" aria-label="Guest preview">
          <p className="eyebrow">Guest preview</p>
          <div className="preview-card">
            <CoverThumb image={existingEvent?.coverImage} seed={values.name || 'new-event'} className="preview-card__cover" />
            <div className="preview-card__body">
              <span className="preview-card__meta">
                <ClockIcon />{' '}
                {values.startsAt
                  ? new Date(values.startsAt).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                  : 'Pick a date'}
              </span>
              <strong className="preview-card__title">{values.name || 'Your event name'}</strong>
              <span className="preview-card__place">
                <PinIcon /> {[values.venueName, values.city].filter(Boolean).join(' · ') || (values.onlineUrl ? 'Online' : 'Add a location')}
              </span>
              {values.description && <p className="preview-card__description">{values.description}</p>}
            </div>
          </div>
          {!isEditing && <p className="field__hint">You can add a cover photo and gallery after creating the event.</p>}
        </aside>
      </form>
    </div>
  );
}
