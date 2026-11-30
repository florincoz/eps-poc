import type { ReactNode } from 'react';

export function AnalyticsPanel({
  title,
  description,
  actions,
  className = '',
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`analytics-panel ${className}`}>
      <header className="analytics-panel__header">
        <div>
          <h2 className="analytics-panel__title">{title}</h2>
          {description && <p className="analytics-panel__description">{description}</p>}
        </div>
        {actions && <div className="analytics-panel__actions">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export function PanelEmpty({ children }: { children: ReactNode }) {
  return <p className="analytics-panel__empty">{children}</p>;
}
