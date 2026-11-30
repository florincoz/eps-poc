import { useEffect, useState } from 'react';
import type { EventImageInterface } from '../../api/interfaces/event-image.interface';
import { Dialog } from '../../components/Dialog';
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/Icons';

export function EventGallery({ images, eventName }: { images: EventImageInterface[]; eventName: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    if (openIndex === null) {
      return;
    }
    function navigateWithArrows(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') {
        setOpenIndex((index) => (index === null ? index : (index + 1) % images.length));
      } else if (event.key === 'ArrowLeft') {
        setOpenIndex((index) => (index === null ? index : (index - 1 + images.length) % images.length));
      }
    }
    document.addEventListener('keydown', navigateWithArrows);
    return () => document.removeEventListener('keydown', navigateWithArrows);
  }, [openIndex, images.length]);

  if (images.length === 0) {
    return null;
  }

  const openImage = openIndex === null ? null : images[openIndex];

  return (
    <section className="gallery" aria-labelledby="gallery-title">
      <div className="gallery__heading">
        <h2 id="gallery-title" className="panel-title">
          Gallery
        </h2>
        <span className="mono muted">{images.length} photo{images.length === 1 ? '' : 's'}</span>
      </div>
      <div className={`gallery__grid gallery__grid--${Math.min(images.length, 5)}`}>
        {images.slice(0, 5).map((image, index) => (
          <button
            key={image.id}
            type="button"
            className="gallery__tile"
            onClick={() => setOpenIndex(index)}
            aria-label={`Open photo ${index + 1}${image.altText ? `: ${image.altText}` : ''}`}
          >
            <img src={image.url} alt="" loading="lazy" />
            {index === 4 && images.length > 5 && (
              <span className="gallery__more">+{images.length - 5}</span>
            )}
          </button>
        ))}
      </div>

      {openImage && openIndex !== null && (
        <Dialog label={`${eventName} photo ${openIndex + 1} of ${images.length}`} onClose={() => setOpenIndex(null)} className="lightbox">
          <figure className="lightbox__figure">
            <img src={openImage.url} alt={openImage.altText ?? eventName} />
            <figcaption>
              <span>{openImage.altText ?? eventName}</span>
              <span className="mono">
                {openIndex + 1} / {images.length}
              </span>
            </figcaption>
          </figure>
          {images.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox__nav lightbox__nav--previous icon-button"
                onClick={() => setOpenIndex((openIndex - 1 + images.length) % images.length)}
                aria-label="Previous photo"
              >
                <ChevronLeftIcon />
              </button>
              <button
                type="button"
                className="lightbox__nav lightbox__nav--next icon-button"
                onClick={() => setOpenIndex((openIndex + 1) % images.length)}
                aria-label="Next photo"
              >
                <ChevronRightIcon />
              </button>
            </>
          )}
        </Dialog>
      )}
    </section>
  );
}
