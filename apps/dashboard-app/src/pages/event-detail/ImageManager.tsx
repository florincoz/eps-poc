import { useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import type { EventImageInterface } from '../../api/interfaces/event-image.interface';
import { addEventImage, deleteEventImage, updateEventImage } from '../../api/merchant-api';
import { ChevronLeftIcon, ChevronRightIcon, ImageIcon, PlusIcon, TrashIcon, WarningIcon } from '../../components/Icons';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { useToast } from '../../toasts/ToastProvider';

export function ImageManager({
  eventId,
  images,
  onImagesChanged,
}: {
  eventId: string;
  images: EventImageInterface[];
  onImagesChanged: () => Promise<void>;
}) {
  const { session, handleProtectedError } = useMerchantSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const [url, setUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [busyImageId, setBusyImageId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runImageChange(imageId: string, change: () => Promise<unknown>, successMessage: string) {
    setBusyImageId(imageId);
    setError(null);
    try {
      await change();
      await onImagesChanged();
      showToast(successMessage);
    } catch (changeError) {
      if (!handleProtectedError(changeError)) {
        setError(describeError(changeError));
      }
    } finally {
      setBusyImageId(null);
    }
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!/^https?:\/\/\S+$/i.test(url.trim())) {
      setError('Paste an image link that starts with http:// or https://.');
      return;
    }
    setIsAdding(true);
    setError(null);
    try {
      const nextSortOrder = images.reduce((highest, image) => Math.max(highest, image.sortOrder + 1), 0);
      await addEventImage(eventId, { url: url.trim(), altText: altText.trim() || null, sortOrder: nextSortOrder }, accessToken);
      setUrl('');
      setAltText('');
      await onImagesChanged();
      showToast(images.length === 0 ? 'Cover photo added. The event went back to review.' : 'Photo added. The event went back to review.');
    } catch (addError) {
      if (!handleProtectedError(addError)) {
        setError(describeError(addError));
      }
    } finally {
      setIsAdding(false);
    }
  }

  async function moveImage(index: number, direction: -1 | 1) {
    const reordered = [...images];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(index + direction, 0, moved);
    await runImageChange(
      moved.id,
      async () => {
        for (const [position, image] of reordered.entries()) {
          if (image.sortOrder !== position) {
            await updateEventImage(eventId, image.id, { sortOrder: position }, accessToken);
          }
        }
      },
      index + direction === 0 ? 'New cover photo set.' : 'Photo order updated.',
    );
  }

  return (
    <section className="panel" aria-labelledby="images-title">
      <div className="panel__header">
        <h2 id="images-title" className="panel-title">
          Photos
        </h2>
        <span className="muted">The first photo is the cover guests see in search.</span>
      </div>

      {images.length === 0 ? (
        <div className="image-empty">
          <ImageIcon />
          <p>Events with a cover photo stand out in search results. Add one below.</p>
        </div>
      ) : (
        <ol className="image-grid">
          {images.map((image, index) => (
            <li key={image.id} className={`image-tile ${busyImageId === image.id ? 'is-busy' : ''}`}>
              <img src={image.url} alt={image.altText ?? ''} loading="lazy" />
              {index === 0 && <span className="image-tile__cover">Cover</span>}
              <div className="image-tile__actions">
                <button type="button" className="icon-button" onClick={() => moveImage(index, -1)} disabled={index === 0 || busyImageId !== null} aria-label="Move earlier">
                  <ChevronLeftIcon />
                </button>
                <button type="button" className="icon-button" onClick={() => moveImage(index, 1)} disabled={index === images.length - 1 || busyImageId !== null} aria-label="Move later">
                  <ChevronRightIcon />
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--danger"
                  onClick={() => runImageChange(image.id, () => deleteEventImage(eventId, image.id, accessToken), 'Photo removed.')}
                  disabled={busyImageId !== null}
                  aria-label="Remove photo"
                >
                  <TrashIcon />
                </button>
              </div>
              {image.altText && <span className="image-tile__alt">{image.altText}</span>}
            </li>
          ))}
        </ol>
      )}

      <form className="image-form" onSubmit={handleAdd}>
        <div className="field">
          <label className="field__label" htmlFor="image-url">
            Image link
          </label>
          <input id="image-url" className="input" type="url" placeholder="https://images.example.com/photo.jpg" value={url} onChange={(event) => setUrl(event.target.value)} maxLength={2048} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="image-alt">
            Description for screen readers
          </label>
          <input id="image-alt" className="input" placeholder="Saxophone player under warm stage lights" value={altText} onChange={(event) => setAltText(event.target.value)} maxLength={300} />
        </div>
        <button type="submit" className="button button--ghost" disabled={isAdding || !url.trim()}>
          {isAdding ? <span className="spinner" /> : <PlusIcon />} Add photo
        </button>
      </form>

      {error && (
        <p className="form-error" role="alert">
          <WarningIcon /> {error}
        </p>
      )}
    </section>
  );
}
