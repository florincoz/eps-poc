import type { ReactNode } from 'react';
import { RefreshIcon, WarningIcon } from './Icons';

export function EventCardSkeletons({ count = 6 }: { count?: number }) {
  return (
    <div className="event-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="event-card event-card--skeleton">
          <div className="event-card__media skeleton" />
          <div className="event-card__body">
            <div className="skeleton skeleton--line" style={{ width: '40%' }} />
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--line" style={{ width: '65%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__orb" aria-hidden="true">
        {icon}
      </div>
      <h3 className="empty-state__title">{title}</h3>
      {children && <div className="empty-state__body">{children}</div>}
      {actions && <div className="empty-state__actions">{actions}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went off course',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="empty-state empty-state--error" role="alert">
      <div className="empty-state__orb" aria-hidden="true">
        <WarningIcon />
      </div>
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__body">{message}</p>
      {onRetry && (
        <div className="empty-state__actions">
          <button type="button" className="button button--ghost" onClick={onRetry}>
            <RefreshIcon /> Try again
          </button>
        </div>
      )}
    </div>
  );
}
