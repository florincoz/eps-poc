import { useState, type CSSProperties } from 'react';
import type { EventImageInterface } from '../api/interfaces/event-image.interface';
import type { EventStatus } from '../api/interfaces/moderated-event.interface';
import { statusLabels } from '../utils/event-format';

function hashText(text: string): number {
  let hash = 0;
  for (const character of text) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return Math.abs(hash);
}

export function CoverThumb({
  image,
  seed,
  className = '',
}: {
  image: EventImageInterface | null | undefined;
  seed: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const hue = hashText(seed) % 360;
  return (
    <div className={`cover-thumb ${className}`} style={{ '--cover-hue': hue } as CSSProperties}>
      {image && !failed ? (
        <img src={image.url} alt={image.altText ?? ''} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="cover-thumb__planet" aria-hidden="true" />
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: EventStatus }) {
  return <span className={`status-badge status-badge--${status}`}>{statusLabels[status]}</span>;
}
