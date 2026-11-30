import type { ActionCardInterface } from '../../api/interfaces/action-card.interface';
import type { DemandSegmentInterface } from '../../api/interfaces/demand-segment.interface';
import type { InterestGroupInterface } from '../../api/interfaces/interest-group.interface';
import { DemandOutlookChart } from '../../components/charts/AnalyticsCharts';
import { ArrowRightIcon, SparkleIcon } from '../../components/Icons';
import { Link } from '../../router/router';
import { formatCount, formatRate, formatShortDate, titleCase } from '../../utils/analytics-format';
import { PanelEmpty } from './AnalyticsPanel';

const figureLabels: Record<string, string> = {
  searches: 'Searches',
  upcomingEvents: 'Upcoming events',
  latestWeekSearches: 'Searches last week',
  previousWeekSearches: 'Searches the week before',
  detailViews: 'Detail views',
  rsvps: 'Reservations',
  rsvpsPerDetailView: 'Conversion',
  confirmedRsvps: 'Reserved now',
  capacity: 'Capacity',
  estimatedRsvps: 'Expected final',
  lowerRsvps: 'Low estimate',
  upperRsvps: 'High estimate',
};

function actionKind(card: ActionCardInterface): { label: string; tone: string } {
  if (card.id.startsWith('supply:')) return { label: 'Supply gap', tone: 'supply' };
  if (card.id.startsWith('conversion:')) return { label: 'Conversion', tone: 'conversion' };
  if (card.id.includes('likely_to_fill')) return { label: 'Selling fast', tone: 'capacity' };
  return { label: 'Attendance', tone: 'attendance' };
}

function inPlainLanguage(text: string): string {
  return text.replace(/\bRSVPs\b/g, 'reservations').replace(/\bRSVP\b/g, 'reservation');
}

function formatFigure(key: string, value: number): string {
  return key === 'rsvpsPerDetailView' ? formatRate(value) : formatCount(value);
}

export function ActionCards({ cards, source }: { cards: ActionCardInterface[]; source: 'ai' | 'rules' }) {
  if (cards.length === 0) {
    return <PanelEmpty>No recommended actions right now. They appear when demand, conversion or capacity signals stand out.</PanelEmpty>;
  }
  return (
    <div className="action-cards">
      <p className="action-cards__source">
        <SparkleIcon /> {source === 'ai' ? 'Recommendations refined by AI from the figures below' : 'Rule-based recommendations from the figures below'}
      </p>
      {cards.map((card) => {
        const kind = actionKind(card);
        const target = card.target.eventName ?? [card.target.city, card.target.category].filter(Boolean).map((part) => titleCase(part)).join(' · ');
        return (
          <article key={card.id} className={`action-card action-card--${kind.tone}`}>
            <header className="action-card__header">
              <span className="action-card__kind">{kind.label}</span>
              <span className="action-card__target">{target}</span>
            </header>
            <p className="action-card__recommendation">{inPlainLanguage(card.recommendation)}</p>
            <dl className="action-card__figures">
              {Object.entries(card.figures).map(([key, value]) => (
                <div key={key}>
                  <dt>{figureLabels[key] ?? key}</dt>
                  <dd>{formatFigure(key, value)}</dd>
                </div>
              ))}
            </dl>
            {card.target.eventId && (
              <Link to={`/events/${card.target.eventId}/analytics`} className="text-link">
                Open event analytics <ArrowRightIcon />
              </Link>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function InterestGroups({ groups }: { groups: InterestGroupInterface[] }) {
  if (groups.length === 0) {
    return <PanelEmpty>Search themes appear once a phrase has been searched at least twice.</PanelEmpty>;
  }
  return (
    <div className="interest-groups">
      {groups.slice(0, 10).map((group) => {
        const total = group.terms.reduce((sum, term) => sum + term.searches, 0);
        return (
          <div key={group.label} className="interest-group">
            <div className="interest-group__header">
              <strong>{titleCase(group.label)}</strong>
              <span className="muted">{formatCount(total)} searches</span>
            </div>
            {group.terms.length > 1 && (
              <div className="interest-group__terms">
                {group.terms.map((term) => (
                  <span key={term.term} className="chip chip--static">
                    {term.term} · {formatCount(term.searches)}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DemandOutlook({
  status,
  range,
  segments,
}: {
  status: 'estimated' | 'insufficient_history';
  range: { from: string; to: string };
  segments: DemandSegmentInterface[];
}) {
  if (status !== 'estimated' || segments.length === 0) {
    return (
      <PanelEmpty>
        The outlook needs four completed weeks of tracking, with at least 20 searches for a city or category
        across three of them.
      </PanelEmpty>
    );
  }
  return (
    <div className="outlook-grid">
      {segments.slice(0, 6).map((segment) => {
        const label = [segment.city, segment.category].filter(Boolean).map((part) => titleCase(part)).join(' · ');
        const [latest, previous] = segment.weeklySearches;
        const rising = latest > previous;
        return (
          <article key={`${segment.dimension}-${label}`} className="outlook-card">
            <header>
              <span className="outlook-card__dimension">
                {segment.dimension === 'cityCategory' ? 'City + category' : segment.dimension === 'city' ? 'City' : 'Category'}
              </span>
              <strong>{label}</strong>
            </header>
            <DemandOutlookChart weeklySearches={segment.weeklySearches} estimate={segment.estimatedSearches} />
            <p className="outlook-card__estimate">
              <strong>{formatCount(segment.estimatedSearches.estimated)}</strong> searches expected {formatShortDate(range.from)}–
              {formatShortDate(range.to)}
              <span className="muted">
                {' '}
                · range {formatCount(segment.estimatedSearches.lower)}–{formatCount(segment.estimatedSearches.upper)} ·{' '}
                {rising ? '▲ rising' : latest < previous ? '▼ cooling' : '• steady'}
              </span>
            </p>
          </article>
        );
      })}
    </div>
  );
}
