import { scopedEventsSql, weeklyComparisonWindowsSql } from './analytics-reports.sql';

const officeSearchSql = `
  SELECT hour, query_text, searches, results, no_results, few_results, city, category
  FROM analytics_search_hourly
  WHERE $3::uuid IS NULL AND $4::uuid IS NULL
    AND ($5::text IS NULL OR city = $5) AND ($6::text IS NULL OR category = $6)
`;

const attributedSearchSql = `
  WITH scoped_events AS (${scopedEventsSql})
  SELECT match.search_id, match.hour, match.query_text, event.city, event.category
  FROM analytics_search_attribution AS match JOIN scoped_events AS event ON event.id = match.event_id
  WHERE ($3::uuid IS NULL OR match.merchant_id = $3)
`;

const inSelectedWindow = `
  hour >= ($1::date::timestamp AT TIME ZONE 'UTC') AND hour < ($2::date::timestamp AT TIME ZONE 'UTC')
`;

export const officeSearchSummarySql = `
  WITH searches AS (${officeSearchSql})
  SELECT coalesce(sum(searches), 0)::float8 AS searches, coalesce(sum(results), 0)::float8 AS results,
    coalesce(sum(no_results), 0)::float8 AS "noResults", coalesce(sum(few_results), 0)::float8 AS "fewResults"
  FROM searches WHERE ${inSelectedWindow}
`;

export const officeLowResultsSql = `
  WITH searches AS (${officeSearchSql})
  SELECT query_text AS term, city, category, sum(searches)::float8 AS searches,
    sum(no_results)::float8 AS "noResults", sum(few_results)::float8 AS "fewResults"
  FROM searches WHERE ${inSelectedWindow} AND query_text <> '[redacted]'
  GROUP BY query_text, city, category
  HAVING sum(searches) >= 2 AND sum(no_results + few_results) > 0
  ORDER BY sum(no_results + few_results) DESC, sum(no_results) DESC, term, city, category LIMIT 20
`;

export function interestTermsSql(officeWide: boolean): string {
  const source = officeWide ? officeSearchSql : attributedSearchSql;
  const count = officeWide ? 'sum(searches)' : 'count(DISTINCT search_id)';
  return `
    WITH searches AS (${source})
    SELECT query_text AS term, ${count}::float8 AS searches
    FROM searches WHERE ${inSelectedWindow} AND query_text <> '[redacted]'
    GROUP BY query_text HAVING ${count} >= 2 ORDER BY searches DESC, term LIMIT 20
  `;
}

export const attributedSearchCountSql = `
  WITH searches AS (${attributedSearchSql})
  SELECT count(DISTINCT search_id)::float8 AS searches FROM searches WHERE ${inSelectedWindow}
`;

export function weeklySearchSql(officeWide: boolean): string {
  const source = officeWide ? officeSearchSql : attributedSearchSql;
  const count = officeWide ? 'coalesce(sum(searches.searches), 0)' : 'count(DISTINCT searches.search_id)';
  return `
    WITH searches AS (${source}), windows AS (${weeklyComparisonWindowsSql})
    SELECT windows.week, windows.period, ${count}::float8 AS searches
    FROM windows LEFT JOIN searches ON searches.hour >= windows.starts AND searches.hour < windows.ends
    GROUP BY windows.week, windows.period
  `;
}

function demandDimensionsSql(officeWide: boolean): string {
  const source = officeWide ? officeSearchSql : attributedSearchSql;
  const dimensions = `
    FROM source
    CROSS JOIN LATERAL (VALUES
      ('city', source.city, NULL::text), ('category', NULL::text, source.category),
      ('cityCategory', source.city, source.category)
    ) AS dimension(kind, city, category)
    WHERE CASE dimension.kind
      WHEN 'cityCategory' THEN dimension.city IS NOT NULL AND dimension.category IS NOT NULL
      ELSE coalesce(dimension.city, dimension.category) IS NOT NULL
    END
  `;
  return officeWide
    ? `WITH source AS (${source})
       SELECT source.hour, dimension.*, source.searches ${dimensions}`
    : `WITH source AS (${source})
       SELECT DISTINCT source.hour, dimension.*, source.search_id, 1 AS searches ${dimensions}`;
}

export const planningSearchDemandSql = `
  WITH demand AS (${demandDimensionsSql(true)}), totals AS (
    SELECT kind, city, category, sum(searches)::float8 AS searches
    FROM demand WHERE kind IN ('city', 'category') AND ${inSelectedWindow}
    GROUP BY kind, city, category HAVING sum(searches) >= 5
  )
  SELECT DISTINCT ON (kind) city, category, searches FROM totals
  ORDER BY kind, searches DESC, city, category
`;

export function historicalDemandSql(officeWide: boolean): string {
  return `
    WITH demand AS (${demandDimensionsSql(officeWide)}), weeks AS (
      SELECT $7::date::timestamp AT TIME ZONE 'UTC' - recent * interval '168 hours' AS ends, recent
      FROM generate_series(0, 3) AS recent
      WHERE $1::date < $2::date
    ), totals AS (
      SELECT kind AS dimension, city, category,
        coalesce(sum(searches) FILTER (WHERE recent = 0), 0)::float8 AS latest,
        coalesce(sum(searches) FILTER (WHERE recent = 1), 0)::float8 AS previous,
        coalesce(sum(searches) FILTER (WHERE recent = 2), 0)::float8 AS earlier,
        coalesce(sum(searches) FILTER (WHERE recent = 3), 0)::float8 AS oldest
      FROM demand JOIN weeks ON hour >= ends - interval '168 hours' AND hour < ends
      GROUP BY kind, city, category
      HAVING count(DISTINCT recent) >= 3 AND sum(searches) >= 20
    ), ranked AS (
      SELECT *, row_number() OVER (PARTITION BY dimension ORDER BY latest DESC, previous DESC, city, category) AS rank
      FROM totals
    )
    SELECT dimension, city, category, latest, previous, earlier, oldest FROM ranked
    WHERE rank <= 10 ORDER BY dimension, rank
  `;
}

export function supplyGapsSql(officeWide: boolean): string {
  return `
    WITH demand AS (${demandDimensionsSql(officeWide)}), pairs AS (
      SELECT city, category, sum(searches)::float8 AS searches
      FROM demand WHERE kind = 'cityCategory' AND ${inSelectedWindow}
      GROUP BY city, category HAVING sum(searches) >= 5
    ), supply AS (
      SELECT lower(btrim(city)) AS city, lower(btrim(category)) AS category, count(*) AS offerings
      FROM events WHERE deleted_at IS NULL AND status = 'published'
        AND starts_at >= $7::timestamptz AND starts_at < $7::timestamptz + interval '168 hours'
      GROUP BY 1, 2
    )
    SELECT pairs.city, pairs.category, searches, coalesce(offerings, 0)::float8 AS "upcomingEvents",
      round(searches::numeric / nullif(offerings, 0), 2)::float8 AS "searchesPerEvent"
    FROM pairs LEFT JOIN supply USING (city, category)
    WHERE offerings IS NULL OR searches >= 5 * offerings
    ORDER BY offerings IS NOT NULL, "searchesPerEvent" DESC, searches DESC, pairs.city, pairs.category
    LIMIT 15
  `;
}
