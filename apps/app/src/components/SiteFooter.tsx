import { platformName, poweredFestivals } from '../brand';
import { ArrowUpRightIcon } from './Icons';
import { BrandMark } from './BrandMark';

const dashboardUrl = import.meta.env.VITE_DASHBOARD_URL ?? 'http://localhost:5174';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <BrandMark />
          <p>
            The ticketing platform behind {poweredFestivals.join(' and ')}, now open to every organizer.
            Describe the evening you want, and we will find it.
          </p>
        </div>
        <div className="site-footer__columns">
          <div>
            <h4>Discover</h4>
            <a href="/">Upcoming events</a>
            <a href="/#how-it-works">How smart search works</a>
          </div>
          <div>
            <h4>Organizers</h4>
            <a href={dashboardUrl}>
              Sell tickets on {platformName} <ArrowUpRightIcon />
            </a>
          </div>
        </div>
      </div>
      <div className="site-footer__legal">
        <span>© {new Date().getFullYear()} {platformName} · Proof of concept</span>
        <span className="mono">Hybrid search · Embeddings · Reranking</span>
      </div>
    </footer>
  );
}
