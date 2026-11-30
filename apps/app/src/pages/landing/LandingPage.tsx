import { platformName, poweredFestivals } from '../../brand';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EventCard } from '../../components/EventCard';
import { ArrowRightIcon, ArrowUpRightIcon, ClockIcon, SearchIcon, SparkleIcon } from '../../components/Icons';
import { EmptyState, ErrorState, EventCardSkeletons } from '../../components/StateViews';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { maximumRankedResults, useEventFeed } from '../../hooks/useEventFeed';
import { navigateTo, useLocationPath } from '../../router/router';
import { rememberDiscoverPath } from '../../utils/discover-path';
import { findLiteralMatches, meaningfulQueryTerms } from '../../utils/query-terms';
import { forgetRecentSearches, readRecentSearches, rememberRecentSearch } from '../../utils/recent-searches';
import { FeaturedEventSpotlight } from './FeaturedEventSpotlight';
import { HowItWorks } from './HowItWorks';
import { QueryLens } from './QueryLens';
import { SearchPipeline } from './SearchPipeline';
import { SmartSearch } from './SmartSearch';
import { Starfield } from './Starfield';
import './landing.css';

const searchDebounceMilliseconds = 450;
const dashboardUrl = import.meta.env.VITE_DASHBOARD_URL ?? 'http://localhost:5174';

const suggestionPrompts = [
  'Family-friendly live music in Bucharest',
  'Quiet jazz evening for two',
  'Learn about AI with other builders',
  'Outdoor plans for the kids',
  'Something to do online tonight',
];

function normalizeQuery(text: string): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length >= 2 ? collapsed : '';
}

function readQueryFromPath(path: string): string {
  return new URLSearchParams(path.split('?')[1] ?? '').get('q') ?? '';
}

export function LandingPage() {
  const path = useLocationPath();
  const [draft, setDraft] = useState(() => readQueryFromPath(path));
  const [debouncedDraft, flushDraft] = useDebouncedValue(draft, searchDebounceMilliseconds);
  const activeQuery = normalizeQuery(debouncedDraft);
  const isSearchMode = activeQuery.length > 0;
  const feed = useEventFeed(activeQuery);
  const [recentSearches, setRecentSearches] = useState(readRecentSearches);
  const resultsRef = useRef<HTMLElement>(null);
  const shouldScrollToResults = useRef(false);

  useEffect(() => {
    const target = activeQuery ? `/?q=${encodeURIComponent(activeQuery)}` : '/';
    navigateTo(target, { replace: true, keepScroll: true });
    rememberDiscoverPath(target);
  }, [activeQuery]);

  useEffect(() => {
    if (feed.status === 'ready' && feed.resolvedQuery && feed.events.length > 0) {
      setRecentSearches(rememberRecentSearch(feed.resolvedQuery));
    }
  }, [feed.status, feed.resolvedQuery, feed.events.length]);

  useEffect(() => {
    if (shouldScrollToResults.current && feed.status !== 'loading') {
      shouldScrollToResults.current = false;
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [feed.status, feed.resolvedQuery]);

  const isPendingTyping = normalizeQuery(draft) !== activeQuery;
  const isSearching = isSearchMode && feed.status === 'loading';
  const queryTerms = useMemo(() => meaningfulQueryTerms(feed.resolvedQuery), [feed.resolvedQuery]);

  function searchNow(text: string) {
    if (normalizeQuery(text) === activeQuery && feed.status !== 'loading') {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    shouldScrollToResults.current = true;
    flushDraft(text);
  }

  function submitSearch() {
    if (normalizeQuery(draft)) {
      searchNow(draft);
    }
  }

  function runPrompt(prompt: string) {
    setDraft(prompt);
    searchNow(prompt);
  }

  function clearSearch() {
    setDraft('');
    flushDraft('');
  }

  const resultCountLabel = feed.hasMore ? `${feed.events.length}+` : String(feed.events.length);
  const showingResolvedSearch = isSearchMode && feed.resolvedQuery === activeQuery;

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__sky" aria-hidden="true">
          <Starfield />
          <div className="hero__nebula" />
          <div className="hero__planet">
            <div className="hero__planet-surface" />
          </div>
          <div className="hero__orbit hero__orbit--one" />
          <div className="hero__orbit hero__orbit--two" />
        </div>

        <div className="hero__content">
          <p className="hero__badge">
            <span className="hero__badge-dot" /> Powering {poweredFestivals.join(' & ')} · Open to every organizer
          </p>
          <h1 id="hero-title" className="display display--hero">
            Don’t search for events.
            <br />
            <em>Describe them.</em>
          </h1>
          <p className="hero__lede">
            Festivals, concerts, workshops and quiet nights out, from every organizer on {platformName}.
            Describe the mood, the company, the place and the time, and it finds what fits.
          </p>

          <div className="hero__search">
            <p className="hero__search-label">
              <SparkleIcon /> Describe what you’re looking for
            </p>
            <SmartSearch
              value={draft}
              onChange={setDraft}
              onSubmit={submitSearch}
              isSearching={isSearching}
            />
            <SearchPipeline isActive={isSearching} />

            <div className="hero__suggestions">
              {draft.trim() === '' && recentSearches.length > 0 ? (
                <>
                  <span className="hero__suggestions-label">
                    <ClockIcon /> Recent
                  </span>
                  {recentSearches.map((recent) => (
                    <button key={recent} type="button" className="chip" onClick={() => runPrompt(recent)}>
                      {recent}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="text-button hero__suggestions-clear"
                    onClick={() => {
                      forgetRecentSearches();
                      setRecentSearches([]);
                    }}
                  >
                    Clear
                  </button>
                </>
              ) : (
                <>
                  <span className="hero__suggestions-label">Try</span>
                  {suggestionPrompts.map((prompt) => (
                    <button key={prompt} type="button" className="chip" onClick={() => runPrompt(prompt)}>
                      {prompt}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        <a className="hero__scroll-cue" href="#discover" aria-label="Jump to events">
          <span />
        </a>
      </section>

      {!isSearchMode && <FeaturedEventSpotlight />}

      <section ref={resultsRef} className="discover" id="discover" aria-live="polite" aria-busy={feed.status === 'loading'}>
        <div className="discover__header">
          {isSearchMode ? (
            <div className="discover__title-block">
              <p className="eyebrow">
                <SparkleIcon /> Ranked by relevance
              </p>
              <h2 className="display display--section">
                {feed.status === 'loading' && !showingResolvedSearch ? (
                  <>Searching for “{activeQuery}”…</>
                ) : feed.status === 'ready' && feed.events.length > 0 ? (
                  <>
                    {resultCountLabel} {feed.events.length === 1 ? 'event matches' : 'events match'}{' '}
                    <em>“{feed.resolvedQuery}”</em>
                  </>
                ) : (
                  <>
                    Results for <em>“{feed.resolvedQuery || activeQuery}”</em>
                  </>
                )}
              </h2>
            </div>
          ) : (
            <div className="discover__title-block">
              <p className="eyebrow">On {platformName} now</p>
              <h2 className="display display--section">
                Upcoming <em>events</em>
              </h2>
            </div>
          )}
          {isSearchMode && (
            <button
              type="button"
              className="button button--ghost"
              onClick={clearSearch}
            >
              Browse all events
            </button>
          )}
        </div>

        {isSearchMode && feed.status === 'ready' && feed.events.length > 0 && feed.resolvedQuery && (
          <QueryLens query={feed.resolvedQuery} events={feed.events.slice(0, 10)} />
        )}

        <div className={`discover__results ${feed.status === 'loading' || isPendingTyping ? 'is-refreshing' : ''}`}>
          {feed.status === 'loading' && feed.events.length === 0 && <EventCardSkeletons />}

          {feed.status === 'error' && (
            <ErrorState
              title={isSearchMode ? 'Search is unavailable right now' : 'We could not load events'}
              message={feed.error ?? 'Please try again.'}
              onRetry={feed.retry}
            />
          )}

          {feed.status === 'ready' && feed.events.length === 0 &&
            (isSearchMode ? (
              <EmptyState
                icon={<SearchIcon />}
                title="Nothing matches that description yet"
                actions={
                  <>
                    {suggestionPrompts.slice(0, 3).map((prompt) => (
                      <button key={prompt} type="button" className="chip" onClick={() => runPrompt(prompt)}>
                        {prompt}
                      </button>
                    ))}
                  </>
                }
              >
                <p>
                  Try fewer details, a nearby city, or a broader mood. New events are added as
                  organizers publish them.
                </p>
              </EmptyState>
            ) : (
              <EmptyState
                icon={<SparkleIcon />}
                title="The sky is quiet tonight"
                actions={
                  <a className="button button--ghost" href={dashboardUrl}>
                    Publish an event <ArrowUpRightIcon />
                  </a>
                }
              >
                <p>No events are published yet. Check back soon, or be the first to host one.</p>
              </EmptyState>
            ))}

          {feed.events.length > 0 && feed.status !== 'error' && (
            <>
              {isSearchMode && showingResolvedSearch ? (
                <div className="event-grid event-grid--ranked">
                  {feed.events.map((event, index) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      index={index}
                      rank={index + 1}
                      variant={index === 0 ? 'featured' : 'default'}
                      matchedTerms={findLiteralMatches(event, queryTerms)}
                    />
                  ))}
                </div>
              ) : (
                <div className="event-grid">
                  {feed.events.map((event, index) => (
                    <EventCard key={event.id} event={event} index={index} />
                  ))}
                </div>
              )}

              <div className="discover__more">
                {feed.loadMoreError && <p className="form-error">{feed.loadMoreError}</p>}
                {feed.hasMore ? (
                  <button type="button" className="button button--ghost button--large" onClick={feed.loadMore} disabled={feed.isLoadingMore}>
                    {feed.isLoadingMore ? <span className="spinner" aria-label="Loading" /> : isSearchMode ? 'Show more matches' : 'Show more events'}
                  </button>
                ) : (
                  isSearchMode &&
                  feed.events.length >= maximumRankedResults && (
                    <p className="discover__cap">
                      Showing the {maximumRankedResults} most relevant matches. Add detail to your
                      description to narrow them down.
                    </p>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <HowItWorks onTryPrompt={runPrompt} />

      <section className="organizer-band" aria-labelledby="organizer-title">
        <div className="organizer-band__glow" aria-hidden="true" />
        <div>
          <p className="eyebrow">For organizers</p>
          <h2 id="organizer-title" className="display display--section">
            The engine behind {poweredFestivals.join(' and ')}. <em>Now open to you.</em>
          </h2>
          <p className="section-heading__lede">
            Publish once and sell on the same platform that runs {poweredFestivals.join(' and ')}.{' '}
            {platformName} indexes your event by meaning, so it appears for people who describe exactly
            what you offer.
          </p>
        </div>
        <a className="button button--light button--large" href={dashboardUrl}>
          Open the organizer dashboard <ArrowRightIcon />
        </a>
      </section>
    </>
  );
}
