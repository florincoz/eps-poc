import { useId } from 'react';
import { platformName } from '../brand';

export function BrandMark({ withWordmark = true }: { withWordmark?: boolean }) {
  const id = useId();
  const gradientId = `${id}-gradient`;
  const maskId = `${id}-ticket`;
  return (
    <span className="brand-mark">
      <svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8df3e4" />
            <stop offset="0.5" stopColor="#3ec7e0" />
            <stop offset="1" stopColor="#4f6dff" />
          </linearGradient>
          <mask id={maskId}>
            <rect width="40" height="40" rx="11" fill="#fff" />
            <circle cx="0" cy="20" r="5.5" fill="#000" />
            <circle cx="40" cy="20" r="5.5" fill="#000" />
          </mask>
        </defs>
        <rect width="40" height="40" rx="11" fill={`url(#${gradientId})`} mask={`url(#${maskId})`} />
        <circle cx="20" cy="20" r="7" fill="#0b0910" />
        <circle cx="20" cy="20" r="3" fill="#fff4ea" />
      </svg>
      {withWordmark && (
        <span className="brand-mark__word">
          {platformName.slice(0, 5)}
          <span className="brand-mark__accent">{platformName.slice(5)}</span>
        </span>
      )}
    </span>
  );
}
