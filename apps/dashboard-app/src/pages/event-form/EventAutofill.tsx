import { useEffect, useRef, useState } from 'react';
import { describeError } from '../../api/api-client';
import type { EventDraftInterface } from '../../api/interfaces/event-draft.interface';
import { draftMerchantEvent } from '../../api/merchant-api';
import { SparkleIcon } from '../../components/Icons';
import { useMerchantSession } from '../../session/MerchantSessionProvider';

export function EventAutofill({ timeZone, onDraft }: {
  timeZone: string;
  onDraft: (draft: EventDraftInterface, requestedTimeZone: string) => void;
}) {
  const { session, handleProtectedError } = useMerchantSession();
  const [description, setDescription] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function autofill() {
    if (!session || request.current || !description.trim()) {
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setIsDrafting(true);
    setMessage(null);
    setError(null);
    try {
      const draft = await draftMerchantEvent(description.trim(), timeZone, session.accessToken, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      if (Object.keys(draft).length === 0) {
        setMessage('Add more details, such as a name, date, or location, and try again.');
        return;
      }
      onDraft(draft, timeZone);
      setMessage('Review the event details below and fill in any gaps.');
    } catch (failure) {
      if (!controller.signal.aborted && !handleProtectedError(failure)) {
        setError(describeError(failure));
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setIsDrafting(false);
      }
    }
  }

  return (
    <section className="form-card event-planning__autofill" aria-labelledby="event-autofill-title">
      <h2 className="panel-title event-planning__title" id="event-autofill-title">
        <SparkleIcon /> Describe your event
      </h2>
      <div className="field">
        <textarea
          id="event-brief"
          className="input input--textarea"
          aria-labelledby="event-autofill-title"
          aria-describedby="event-brief-hint"
          rows={4}
          maxLength={4000}
          value={description}
          readOnly={isDrafting}
          onChange={(event) => {
            setDescription(event.target.value);
            setMessage(null);
            setError(null);
          }}
          placeholder="Jazz in the Attic at Green Hours in Bucharest on 12 December at 7 pm, with a live trio and room for 60 guests."
        />
        <p className="field__hint" id="event-brief-hint">AI fills in empty fields using the details you share.</p>
      </div>
      <button type="button" className="button button--primary event-planning__autofill-button" disabled={isDrafting || !description.trim()} onClick={autofill}>
        {isDrafting && <span className="spinner spinner--dark" aria-hidden="true" />}
        {isDrafting ? 'Filling in details…' : 'Autofill form'}
      </button>
      {message && <p className="field__hint" role="status">{message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
