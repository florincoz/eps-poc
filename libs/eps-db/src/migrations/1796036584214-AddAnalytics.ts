import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAnalytics1796036584214 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE events ADD COLUMN category varchar(100);

      CREATE TABLE analytics_activity (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        kind text NOT NULL CHECK (kind IN
          ('search', 'impression', 'click', 'detail_view', 'rsvp_change', 'like', 'unlike')),
        event_id uuid,
        merchant_id uuid,
        session_id uuid,
        request_id uuid,
        query_text varchar(500),
        search_city varchar(100),
        search_category varchar(100),
        result_count integer CHECK (result_count >= 0),
        previous_rsvp event_attendance_status,
        next_rsvp event_attendance_status,
        CHECK ((kind = 'search' AND event_id IS NULL AND query_text IS NOT NULL AND result_count IS NOT NULL)
          OR (kind <> 'search' AND event_id IS NOT NULL AND query_text IS NULL AND result_count IS NULL)),
        CHECK (request_id IS NULL OR session_id IS NOT NULL),
        CHECK (kind <> 'rsvp_change' OR previous_rsvp IS DISTINCT FROM next_rsvp)
      );
      CREATE UNIQUE INDEX analytics_activity_request
        ON analytics_activity (session_id, request_id) WHERE request_id IS NOT NULL;
      CREATE INDEX analytics_activity_rsvp_event_time
        ON analytics_activity (event_id, occurred_at) WHERE kind = 'rsvp_change';

      CREATE TABLE analytics_search_matches (
        search_id bigint NOT NULL REFERENCES analytics_activity (id),
        event_id uuid NOT NULL,
        merchant_id uuid,
        PRIMARY KEY (search_id, event_id)
      );

      CREATE FUNCTION eps_analytics_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Analytics activity is append-only';
      END;
      $$;
      CREATE TRIGGER analytics_activity_append_only
        BEFORE UPDATE OR DELETE OR TRUNCATE ON analytics_activity
        FOR EACH STATEMENT EXECUTE FUNCTION eps_analytics_append_only();
      CREATE TRIGGER analytics_search_matches_append_only
        BEFORE UPDATE OR DELETE OR TRUNCATE ON analytics_search_matches
        FOR EACH STATEMENT EXECUTE FUNCTION eps_analytics_append_only();

      CREATE TABLE analytics_mutation_receipts (
        key_hash bytea PRIMARY KEY,
        action text NOT NULL
      );
      CREATE TABLE analytics_refresh_state (
        singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
        tracking_started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        refreshed_at timestamptz
      );
      INSERT INTO analytics_refresh_state DEFAULT VALUES;
      CREATE TABLE analytics_insight_cache (
        cache_key text PRIMARY KEY,
        payload jsonb NOT NULL,
        expires_at timestamptz NOT NULL
      );

      CREATE FUNCTION eps_analytics_record_state_change() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        changed_event uuid;
        activity_kind text;
        previous_status event_attendance_status;
        next_status event_attendance_status;
      BEGIN
        IF TG_OP = 'DELETE' THEN
          changed_event := OLD.event_id;
        ELSE
          changed_event := NEW.event_id;
        END IF;
        IF TG_TABLE_NAME = 'event_attendees' THEN
          activity_kind := 'rsvp_change';
          IF TG_OP <> 'INSERT' THEN
            previous_status := OLD.status;
          END IF;
          IF TG_OP <> 'DELETE' THEN
            next_status := NEW.status;
          END IF;
          IF previous_status IS NOT DISTINCT FROM next_status THEN
            RETURN NULL;
          END IF;
        ELSE
          activity_kind := CASE WHEN TG_OP = 'DELETE' THEN 'unlike' ELSE 'like' END;
        END IF;
        INSERT INTO analytics_activity
          (kind, event_id, merchant_id, session_id, previous_rsvp, next_rsvp)
        SELECT activity_kind, event.id, event.merchant_id,
          NULLIF(current_setting('eps.analytics_session', true), '')::uuid,
          previous_status, next_status
        FROM events AS event WHERE event.id = changed_event;
        RETURN NULL;
      END;
      $$;
      CREATE TRIGGER analytics_attendance_changes
        AFTER INSERT OR UPDATE OF status OR DELETE ON event_attendees
        FOR EACH ROW EXECUTE FUNCTION eps_analytics_record_state_change();
      CREATE TRIGGER analytics_like_changes
        AFTER INSERT OR DELETE ON event_likes
        FOR EACH ROW EXECUTE FUNCTION eps_analytics_record_state_change();

      CREATE MATERIALIZED VIEW analytics_event_hourly AS
      SELECT date_trunc('hour', occurred_at, 'UTC') AS hour, event_id, merchant_id,
        count(*) FILTER (WHERE kind = 'impression') AS impressions,
        count(*) FILTER (WHERE kind = 'click') AS clicks,
        count(*) FILTER (WHERE kind = 'detail_view') AS detail_views,
        count(*) FILTER (WHERE kind = 'rsvp_change' AND next_rsvp = 'attending') AS rsvps,
        count(*) FILTER (WHERE kind = 'rsvp_change' AND next_rsvp = 'declined') AS declines,
        count(*) FILTER (WHERE kind = 'like') AS likes,
        count(*) FILTER (WHERE kind = 'unlike') AS unlikes
      FROM analytics_activity
      WHERE event_id IS NOT NULL
      GROUP BY 1, 2, 3;
      CREATE UNIQUE INDEX analytics_event_hourly_key
        ON analytics_event_hourly (hour, event_id, merchant_id) NULLS NOT DISTINCT;
      CREATE INDEX analytics_event_hourly_event_time ON analytics_event_hourly (event_id, hour);

      CREATE MATERIALIZED VIEW analytics_search_hourly AS
      SELECT date_trunc('hour', occurred_at, 'UTC') AS hour, query_text, search_city AS city,
        search_category AS category, count(*) AS searches, sum(result_count) AS results,
        count(*) FILTER (WHERE result_count = 0) AS no_results,
        count(*) FILTER (WHERE result_count BETWEEN 1 AND 3) AS few_results
      FROM analytics_activity WHERE kind = 'search' GROUP BY 1, 2, 3, 4;
      CREATE UNIQUE INDEX analytics_search_hourly_key
        ON analytics_search_hourly (hour, query_text, city, category) NULLS NOT DISTINCT;

      CREATE MATERIALIZED VIEW analytics_search_attribution AS
      SELECT match.search_id, match.event_id, match.merchant_id,
        date_trunc('hour', activity.occurred_at, 'UTC') AS hour, activity.query_text
      FROM analytics_search_matches AS match
      JOIN analytics_activity AS activity ON activity.id = match.search_id;
      CREATE UNIQUE INDEX analytics_search_attribution_key
        ON analytics_search_attribution (search_id, event_id);
      CREATE INDEX analytics_search_attribution_event_time
        ON analytics_search_attribution (event_id, hour);

      CREATE MATERIALIZED VIEW analytics_journey_steps AS
      SELECT id, occurred_at, event_id, merchant_id, session_id, kind
      FROM analytics_activity
      WHERE session_id IS NOT NULL AND (kind IN ('impression', 'detail_view')
        OR (kind = 'rsvp_change' AND next_rsvp = 'attending'));
      CREATE UNIQUE INDEX analytics_journey_steps_key ON analytics_journey_steps (id);
      CREATE INDEX analytics_journey_steps_event_time ON analytics_journey_steps (event_id, occurred_at);

      WITH permission AS (
        INSERT INTO permissions (code, name) VALUES ('analytics.read', 'Read office analytics')
        RETURNING id
      )
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT roles.id, permission.id FROM roles CROSS JOIN permission WHERE roles.code = 'office-admin';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM permissions WHERE code = 'analytics.read';
      DROP MATERIALIZED VIEW analytics_journey_steps, analytics_search_attribution,
        analytics_search_hourly, analytics_event_hourly;
      DROP TRIGGER analytics_attendance_changes ON event_attendees;
      DROP TRIGGER analytics_like_changes ON event_likes;
      DROP FUNCTION eps_analytics_record_state_change();
      DROP TABLE analytics_search_matches, analytics_activity, analytics_mutation_receipts,
        analytics_refresh_state, analytics_insight_cache;
      DROP FUNCTION eps_analytics_append_only();
      ALTER TABLE events DROP COLUMN category;
    `);
  }
}
