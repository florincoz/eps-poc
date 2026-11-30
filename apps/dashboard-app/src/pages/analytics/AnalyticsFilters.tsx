import { formatDateTime, formatRange, titleCase } from '../../utils/analytics-format';

export const rangePresets = [
  { days: 7, label: '7 days' },
  { days: 28, label: '28 days' },
  { days: 90, label: '90 days' },
  { days: 180, label: '180 days' },
];

export function AnalyticsFilters({
  days,
  onDaysChange,
  cities,
  city,
  onCityChange,
  categories,
  category,
  onCategoryChange,
  window,
  refreshedAt,
}: {
  days: number;
  onDaysChange: (days: number) => void;
  cities?: string[];
  city?: string;
  onCityChange?: (city: string) => void;
  categories?: string[];
  category?: string;
  onCategoryChange?: (category: string) => void;
  window?: { from: string; to: string };
  refreshedAt?: string | null;
}) {
  return (
    <div className="analytics-filters">
      <div className="filter-tabs analytics-filters__range" role="tablist" aria-label="Date range">
        {rangePresets.map((preset) => (
          <button
            key={preset.days}
            type="button"
            role="tab"
            aria-selected={days === preset.days}
            className={`filter-tabs__item ${days === preset.days ? 'is-active' : ''}`}
            onClick={() => onDaysChange(preset.days)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      {cities && onCityChange && cities.length > 0 && (
        <label className="analytics-filters__select">
          <span>City</span>
          <select className="input" value={city ?? ''} onChange={(event) => onCityChange(event.target.value)}>
            <option value="">All cities</option>
            {cities.map((option) => (
              <option key={option} value={option}>
                {titleCase(option)}
              </option>
            ))}
          </select>
        </label>
      )}
      {categories && onCategoryChange && categories.length > 0 && (
        <label className="analytics-filters__select">
          <span>Category</span>
          <select className="input" value={category ?? ''} onChange={(event) => onCategoryChange(event.target.value)}>
            <option value="">All categories</option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {titleCase(option)}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="analytics-filters__meta">
        {window && <span>{formatRange(window.from, window.to)}</span>}
        {refreshedAt && <span>Snapshot {formatDateTime(refreshedAt)}</span>}
      </p>
    </div>
  );
}
