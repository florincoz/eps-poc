import { scopedEventsSql } from '../analytics-reports/analytics-reports.sql';

export const forecastTargetsSql = `
  WITH scoped_events AS (${scopedEventsSql})
  SELECT event.id AS "eventId", event.name, event.merchant_id AS "merchantId", event.city,
    event.category, event.starts_at AS "startsAt", event.capacity, event.status,
    pace.since AS "observedFrom", coalesce(history.net, 0)::float8 AS "recentNetRsvps",
    (SELECT count(*) FROM event_attendees WHERE event_id = event.id AND status = 'attending')
      ::float8 AS "confirmedRsvps"
  FROM scoped_events AS event CROSS JOIN analytics_refresh_state AS state
  CROSS JOIN LATERAL (
    SELECT greatest(event.created_at, state.tracking_started_at, $7::timestamptz - interval '168 hours') AS since
  ) AS pace
  LEFT JOIN LATERAL (
    SELECT sum((next_rsvp IS NOT DISTINCT FROM 'attending')::int
      - (previous_rsvp IS NOT DISTINCT FROM 'attending')::int) AS net
    FROM analytics_activity AS activity
    WHERE activity.kind = 'rsvp_change' AND activity.event_id = event.id
      AND activity.occurred_at >= pace.since AND activity.occurred_at < $7::timestamptz
      AND ($3::uuid IS NULL OR activity.merchant_id = $3)
  ) AS history ON true
  WHERE $1::date < $2::date AND event.deleted_at IS NULL
    AND ($8::boolean OR (event.status = 'published' AND event.starts_at > $7::timestamptz))
  ORDER BY event.starts_at, event.id LIMIT 12
`;

export const forecastComparablesSql = `
  WITH candidates AS MATERIALIZED (
    SELECT event.id, event.merchant_id, event.starts_at, event.created_at, event.capacity,
      event.starts_at - $5::double precision * interval '1 second' AS cutoff
    FROM events AS event CROSS JOIN analytics_refresh_state AS state
    WHERE event.status = 'published' AND event.deleted_at IS NULL
      AND event.starts_at < $1::timestamptz
      AND event.starts_at >= $1::timestamptz - interval '8760 hours'
      AND event.created_at >= state.tracking_started_at
      AND event.created_at <= event.starts_at - $5::double precision * interval '1 second' - interval '48 hours'
      AND event.updated_at <= event.starts_at - $5::double precision * interval '1 second'
      AND ($2::uuid IS NULL OR event.merchant_id = $2)
      AND (($3::text IS NOT NULL AND lower(btrim(event.category)) = $3)
        OR ($4::text IS NOT NULL AND lower(btrim(event.city)) = $4))
    ORDER BY (CASE WHEN lower(btrim(event.category)) = $3 THEN 2 ELSE 0 END
      + CASE WHEN lower(btrim(event.city)) = $4 THEN 1 ELSE 0 END) DESC, event.starts_at DESC, event.id
    LIMIT 30
  )
  SELECT candidate.starts_at AS "startsAt", candidate.cutoff, candidate.capacity, pace.since AS "paceFrom",
    coalesce(sum(delta) FILTER (WHERE occurred_at < cutoff), 0)::float8 AS "atCutoff",
    coalesce(sum(delta) FILTER (WHERE occurred_at >= pace.since AND occurred_at < cutoff), 0)::float8 AS "paceNet",
    coalesce(sum(delta), 0)::float8 AS "finalRsvps"
  FROM candidates AS candidate
  CROSS JOIN LATERAL (
    SELECT greatest(candidate.created_at, candidate.cutoff - interval '168 hours') AS since
  ) AS pace
  LEFT JOIN LATERAL (
    SELECT occurred_at, (next_rsvp IS NOT DISTINCT FROM 'attending')::int
      - (previous_rsvp IS NOT DISTINCT FROM 'attending')::int AS delta
    FROM analytics_activity
    WHERE kind = 'rsvp_change' AND event_id = candidate.id AND occurred_at < candidate.starts_at
      AND ($2::uuid IS NULL OR merchant_id = $2)
  ) AS history ON true
  GROUP BY candidate.id, candidate.starts_at, candidate.cutoff, candidate.capacity, pace.since
  ORDER BY candidate.starts_at, candidate.id
`;
