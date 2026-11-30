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
    SELECT $1::date AS starts, $2::date AS ends,
      date_trunc('week', $1::date::timestamp)::date AS first_week,
      date_trunc('week', ($2::date - 1)::timestamp)::date AS last_week
  ), weeks AS (
    SELECT first_week + 7 * week_index AS week, starts, ends
    FROM bounds CROSS JOIN LATERAL generate_series(0, (last_week - first_week) / 7) AS week_index
  )
  SELECT weeks.week::timestamp AT TIME ZONE 'UTC' AS week,
    (greatest(weeks.week, weeks.starts) - offsets.days)::timestamp AT TIME ZONE 'UTC' AS starts,
    (least(weeks.week + 7, weeks.ends) - offsets.days)::timestamp AT TIME ZONE 'UTC' AS ends,
    offsets.period
  FROM weeks CROSS JOIN (VALUES ('current', 0), ('previous', 7)) AS offsets(period, days)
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

export const planningEventActivitySql = `
  WITH scoped_events AS (${scopedEventsSql}), scoped_activity AS (${scopedActivitySql})
  SELECT event.category, count(DISTINCT event.id)::float8 AS events,
    sum(activity.detail_views)::float8 AS "detailViews", sum(activity.rsvps)::float8 AS rsvps
  FROM scoped_events AS event JOIN scoped_activity AS activity ON event.id = activity.event_id
  WHERE event.status = 'published' AND event.deleted_at IS NULL AND event.category IS NOT NULL
    AND activity.hour >= ($1::date::timestamp AT TIME ZONE 'UTC')
    AND activity.hour < ($2::date::timestamp AT TIME ZONE 'UTC')
    AND (activity.detail_views > 0 OR activity.rsvps > 0)
  GROUP BY event.category HAVING count(DISTINCT event.id) >= 3 AND sum(activity.rsvps) > 0
  ORDER BY rsvps DESC, "detailViews" DESC, event.category LIMIT 1
`;

function comparisonJourneysSql(windows: string): string {
  return `
    WITH scoped_events AS (${scopedEventsSql}), windows AS (${windows}), ordered_steps AS (
      SELECT windows.week, windows.period, step.event_id, step.session_id, step.occurred_at, step.id, step.kind,
        bool_or(step.kind = 'impression') OVER (
          PARTITION BY windows.week, windows.period, step.event_id, step.session_id
          ORDER BY step.occurred_at, step.id ROWS UNBOUNDED PRECEDING
        ) AS has_impression
      FROM analytics_journey_steps AS step
      JOIN scoped_events AS event ON event.id = step.event_id
      JOIN windows ON step.occurred_at >= windows.starts AND step.occurred_at < windows.ends
      WHERE ($3::uuid IS NULL OR step.merchant_id = $3)
    ), progress AS (
      SELECT week, period, event_id, session_id, kind, has_impression,
        bool_or(kind = 'detail_view' AND has_impression) OVER (
          PARTITION BY week, period, event_id, session_id
          ORDER BY occurred_at, id ROWS UNBOUNDED PRECEDING
        ) AS has_view
      FROM ordered_steps
    ), reached AS (
      SELECT week, period, max(CASE
        WHEN kind = 'rsvp_change' AND has_view THEN 3
        WHEN has_view THEN 2
        WHEN has_impression THEN 1
        ELSE 0 END) AS stage
      FROM progress
      GROUP BY week, period, event_id, session_id
    )
    SELECT windows.week, windows.period,
      count(*) FILTER (WHERE stage >= 1)::float8 AS "impressedSessions",
      count(*) FILTER (WHERE stage >= 2)::float8 AS "viewedSessions",
      count(*) FILTER (WHERE stage = 3)::float8 AS "confirmedSessions"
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
  totals AS (
    SELECT merchant_id, impressions, clicks, detail_views, rsvps, declines, likes, unlikes, 0::bigint AS searches
    FROM scoped_activity WHERE hour >= ($1::date::timestamp AT TIME ZONE 'UTC')
      AND hour < ($2::date::timestamp AT TIME ZONE 'UTC')
    UNION ALL
    SELECT match.merchant_id, 0, 0, 0, 0, 0, 0, 0, count(DISTINCT match.search_id)
    FROM analytics_search_attribution AS match JOIN scoped_events AS event ON event.id = match.event_id
    WHERE match.hour >= ($1::date::timestamp AT TIME ZONE 'UTC')
      AND match.hour < ($2::date::timestamp AT TIME ZONE 'UTC')
    GROUP BY match.merchant_id
  )
  SELECT activity.merchant_id AS "merchantId", merchant.display_name AS "merchantName",
    sum(activity.searches)::float8 AS "matchedSearches", ${volumeSql}
  FROM totals AS activity LEFT JOIN merchants AS merchant ON merchant.id = activity.merchant_id
  GROUP BY activity.merchant_id, merchant.display_name
  ORDER BY "detailViews" DESC, "matchedSearches" DESC, impressions DESC, rsvps DESC, activity.merchant_id LIMIT 25
`;
