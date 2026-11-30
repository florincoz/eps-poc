export const scopedEventsSql = `
  SELECT id, merchant_id, name, starts_at, created_at, capacity, status, deleted_at,
    lower(nullif(btrim(city), '')) AS city, lower(nullif(btrim(venue_name), '')) AS venue,
    lower(nullif(btrim(category), '')) AS category
  FROM events
  WHERE ($3::uuid IS NULL OR merchant_id = $3)
    AND ($4::uuid IS NULL OR id = $4)
    AND ($5::text IS NULL OR lower(btrim(city)) = $5)
    AND ($6::text IS NULL OR lower(btrim(category)) = $6)
`;

export const scopedActivitySql = `
  SELECT activity.* FROM analytics_event_hourly AS activity
  JOIN scoped_events AS event ON event.id = activity.event_id
  WHERE ($3::uuid IS NULL OR activity.merchant_id = $3)
`;

export const volumeSql = `
  coalesce(sum(activity.impressions), 0)::float8 AS impressions,
  coalesce(sum(activity.clicks), 0)::float8 AS clicks,
  coalesce(sum(activity.detail_views), 0)::float8 AS "detailViews",
  coalesce(sum(activity.rsvps), 0)::float8 AS rsvps,
  coalesce(sum(activity.declines), 0)::float8 AS declines,
  coalesce(sum(activity.likes), 0)::float8 AS likes,
  coalesce(sum(activity.unlikes), 0)::float8 AS unlikes
`;

const periodWindowsSql = `
  WITH bounds AS (
    SELECT $1::date::timestamp AT TIME ZONE 'UTC' AS starts,
      $2::date::timestamp AT TIME ZONE 'UTC' AS ends
  )
  SELECT starts AS week, 'current' AS period, starts, ends FROM bounds
  UNION ALL SELECT starts, 'previous', starts - (ends - starts), starts FROM bounds
`;

export const weeklyComparisonWindowsSql = `
  WITH bounds AS (
    SELECT $1::date::timestamp AT TIME ZONE 'UTC' AS starts,
      $2::date::timestamp AT TIME ZONE 'UTC' AS ends
  ), weeks AS (
    SELECT week, greatest(week, starts) AS starts, least(week + interval '168 hours', ends) AS ends
    FROM bounds CROSS JOIN LATERAL generate_series(
      date_trunc('week', starts, 'UTC'), date_trunc('week', ends - interval '1 second', 'UTC'),
      interval '168 hours'
    ) AS week
  )
  SELECT weeks.week, weeks.starts - offsets.shift AS starts, weeks.ends - offsets.shift AS ends,
    offsets.period
  FROM weeks CROSS JOIN (VALUES ('current', interval '0 hours'), ('previous', interval '168 hours'))
    AS offsets(period, shift)
`;

function comparisonVolumesSql(windows: string): string {
  return `
    WITH scoped_events AS (${scopedEventsSql}), scoped_activity AS (${scopedActivitySql}),
    windows AS (${windows})
    SELECT windows.week, windows.period, windows.starts, windows.ends, ${volumeSql}
    FROM windows LEFT JOIN scoped_activity AS activity
      ON activity.hour >= windows.starts AND activity.hour < windows.ends
    GROUP BY windows.week, windows.period, windows.starts, windows.ends
    ORDER BY windows.week, windows.period
  `;
}

export const periodVolumesSql = comparisonVolumesSql(periodWindowsSql);
export const weeklyVolumesSql = comparisonVolumesSql(weeklyComparisonWindowsSql);

export const breakdownSql = `
  WITH scoped_events AS (${scopedEventsSql}), scoped_activity AS (${scopedActivitySql}), totals AS (
    SELECT CASE
      WHEN grouping(event.id) = 0 THEN 'event'
      WHEN grouping(event.venue) = 0 THEN 'venue'
      WHEN grouping(event.city) = 0 THEN 'city'
      ELSE 'category'
    END AS dimension, event.id AS "eventId", event.name, event.city, event.venue, event.category,
    ${volumeSql}
    FROM scoped_activity AS activity JOIN scoped_events AS event ON event.id = activity.event_id
    WHERE activity.hour >= ($1::date::timestamp AT TIME ZONE 'UTC')
      AND activity.hour < ($2::date::timestamp AT TIME ZONE 'UTC')
    GROUP BY GROUPING SETS ((event.id, event.name, event.city, event.venue, event.category),
      (event.city, event.venue), (event.city), (event.category))
    HAVING grouping(event.id) = 0
      OR (grouping(event.venue) = 0 AND event.venue IS NOT NULL)
      OR (grouping(event.venue) = 1 AND grouping(event.city) = 0 AND event.city IS NOT NULL)
      OR (grouping(event.category) = 0 AND event.category IS NOT NULL)
  ), ranked AS (
    SELECT *, row_number() OVER (
      PARTITION BY dimension ORDER BY "detailViews" DESC, impressions DESC, rsvps DESC,
        name, city, venue, category, "eventId"
    ) AS rank FROM totals
  )
  SELECT * FROM ranked WHERE rank <= 15 ORDER BY dimension, rank
`;

function comparisonJourneysSql(windows: string): string {
  return `
    WITH scoped_events AS (${scopedEventsSql}), windows AS (${windows}), steps AS MATERIALIZED (
      SELECT windows.week, windows.period, step.* FROM analytics_journey_steps AS step
      JOIN scoped_events AS event ON event.id = step.event_id
      JOIN windows ON step.occurred_at >= windows.starts AND step.occurred_at < windows.ends
      WHERE ($3::uuid IS NULL OR step.merchant_id = $3)
    ), impressions AS (
      SELECT DISTINCT ON (week, period, event_id, session_id) week, period, event_id, session_id, occurred_at, id
      FROM steps WHERE kind = 'impression' ORDER BY week, period, event_id, session_id, occurred_at, id
    ), views AS (
      SELECT DISTINCT ON (week, period, event_id, session_id)
        week, period, event_id, session_id, step.occurred_at, step.id
      FROM impressions JOIN steps AS step USING (week, period, event_id, session_id)
      WHERE step.kind = 'detail_view' AND (step.occurred_at, step.id) >= (impressions.occurred_at, impressions.id)
      ORDER BY week, period, event_id, session_id, step.occurred_at, step.id
    ), confirmed AS (
      SELECT DISTINCT week, period, event_id, session_id
      FROM views JOIN steps AS step USING (week, period, event_id, session_id)
      WHERE step.kind = 'rsvp_change' AND (step.occurred_at, step.id) >= (views.occurred_at, views.id)
    ), reached AS (
      SELECT week, period, 'impression' AS stage FROM impressions
      UNION ALL SELECT week, period, 'view' FROM views
      UNION ALL SELECT week, period, 'confirmed' FROM confirmed
    )
    SELECT windows.week, windows.period,
      count(*) FILTER (WHERE stage = 'impression')::float8 AS "impressedSessions",
      count(*) FILTER (WHERE stage = 'view')::float8 AS "viewedSessions",
      count(*) FILTER (WHERE stage = 'confirmed')::float8 AS "confirmedSessions"
    FROM windows LEFT JOIN reached USING (week, period)
    GROUP BY windows.week, windows.period
  `;
}

export const periodJourneysSql = comparisonJourneysSql(periodWindowsSql);
export const weeklyJourneysSql = comparisonJourneysSql(weeklyComparisonWindowsSql);

export const currentTotalsSql = `
  WITH scoped_events AS (${scopedEventsSql})
  SELECT
    (SELECT count(*) FROM scoped_events WHERE deleted_at IS NULL)::float8 AS "events",
    (SELECT count(*) FROM event_attendees AS attendance JOIN scoped_events AS event ON event.id = attendance.event_id
      WHERE event.deleted_at IS NULL AND attendance.status = 'attending')::float8 AS rsvps,
    (SELECT count(*) FROM event_attendees AS attendance JOIN scoped_events AS event ON event.id = attendance.event_id
      WHERE event.deleted_at IS NULL AND attendance.status = 'declined')::float8 AS declines,
    (SELECT count(*) FROM event_likes AS likes JOIN scoped_events AS event ON event.id = likes.event_id
      WHERE event.deleted_at IS NULL)::float8 AS likes
  WHERE $1::date < $2::date
`;

export const merchantBreakdownSql = `
  WITH scoped_events AS (${scopedEventsSql}), scoped_activity AS (${scopedActivitySql}),
  event_activity AS (
    SELECT * FROM scoped_activity
    WHERE hour >= ($1::date::timestamp AT TIME ZONE 'UTC') AND hour < ($2::date::timestamp AT TIME ZONE 'UTC')
  ), match_counts AS (
    SELECT match.merchant_id, count(DISTINCT match.search_id)::float8 AS searches
    FROM analytics_search_attribution AS match JOIN scoped_events AS event ON event.id = match.event_id
    WHERE match.hour >= ($1::date::timestamp AT TIME ZONE 'UTC')
      AND match.hour < ($2::date::timestamp AT TIME ZONE 'UTC')
    GROUP BY match.merchant_id
  ), merchant_keys AS (
    SELECT merchant_id FROM event_activity UNION SELECT merchant_id FROM match_counts
  )
  SELECT keys.merchant_id AS "merchantId", merchant.display_name AS "merchantName",
    coalesce(matches.searches, 0) AS "matchedSearches", ${volumeSql}
  FROM merchant_keys AS keys
  LEFT JOIN merchants AS merchant ON merchant.id = keys.merchant_id
  LEFT JOIN event_activity AS activity ON activity.merchant_id IS NOT DISTINCT FROM keys.merchant_id
  LEFT JOIN match_counts AS matches ON matches.merchant_id IS NOT DISTINCT FROM keys.merchant_id
  GROUP BY keys.merchant_id, merchant.display_name, matches.searches
  ORDER BY "detailViews" DESC, "matchedSearches" DESC, impressions DESC, rsvps DESC, keys.merchant_id LIMIT 25
`;
