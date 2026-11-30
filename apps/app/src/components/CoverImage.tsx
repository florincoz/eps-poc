import { useState, type CSSProperties } from 'react';
import type { EventImageInterface } from '../api/interfaces/event-image.interface';

function hashText(text: string): number {
  let hash = 0;
  for (const character of text) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return Math.abs(hash);
}

export function GeneratedCoverArt({ seed, label }: { seed: string; label: string }) {
  const hash = hashText(seed);
  const hue = hash % 360;
  const planetX = 25 + (hash % 50);
  const planetY = 30 + ((hash >> 3) % 40);
  return (
    <div
      className="generated-cover"
      role="img"
      aria-label={label}
      style={
        {
          '--cover-hue': hue,
          '--cover-hue-2': (hue + 70) % 360,
          '--planet-x': `${planetX}%`,
          '--planet-y': `${planetY}%`,
        } as CSSProperties
      }
    >
      <span className="generated-cover__planet" />
      <span className="generated-cover__ring" />
    </div>
  );
}

export function CoverImage({
  image,
  seed,
  name,
  className = '',
}: {
  image: EventImageInterface | null | undefined;
  seed: string;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!image || failed) {
    return (
      <div className={`cover ${className}`}>
        <GeneratedCoverArt seed={seed} label={name} />
      </div>
    );
  }
  return (
    <div className={`cover ${className}`}>
      <img
        src={image.url}
        alt={image.altText ?? name}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
