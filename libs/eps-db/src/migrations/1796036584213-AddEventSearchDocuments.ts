import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEventSearchDocuments1796036584213 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS vector');
    await queryRunner.query(`
      CREATE TABLE event_search_documents (
        event_id uuid PRIMARY KEY,
        document text NOT NULL,
        embedding vector,
        embedding_model text,
        available_at timestamptz NOT NULL DEFAULT now(),
        lease_token uuid,
        CONSTRAINT fk_event_search_documents_event
          FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX idx_event_search_documents_available
        ON event_search_documents (available_at, event_id)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_event_search_documents_keywords
        ON event_search_documents USING gin (to_tsvector('simple', document))
    `);
    await queryRunner.query(`
      CREATE FUNCTION eps_event_search_document(source events)
      RETURNS text LANGUAGE sql STABLE AS $$
        SELECT concat_ws(E'\\n',
          'Event: ' || source.name,
          'Venue: ' || NULLIF(source.venue_name, ''),
          'Address: ' || NULLIF(concat_ws(', ', source.address, source.city, source.postal_code, source.country_code), ''),
          'Starts: ' || to_char(source.starts_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC',
          'Ends: ' || to_char(source.ends_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC',
          'Event time zone: ' || source.time_zone,
          CASE WHEN source.online_url IS NOT NULL THEN 'Online option available' END,
          'Description: ' || NULLIF(source.description, '')
        )
      $$
    `);
    await queryRunner.query(`
      CREATE FUNCTION eps_sync_event_search_document()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.deleted_at IS NOT NULL THEN
          DELETE FROM event_search_documents WHERE event_id = NEW.id;
        ELSE
          INSERT INTO event_search_documents (event_id, document)
          VALUES (NEW.id, eps_event_search_document(NEW))
          ON CONFLICT (event_id) DO UPDATE SET
            document = EXCLUDED.document, embedding = NULL, embedding_model = NULL,
            available_at = now(), lease_token = NULL
          WHERE event_search_documents.document IS DISTINCT FROM EXCLUDED.document;
        END IF;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER sync_event_search_document
      AFTER INSERT OR UPDATE OF name, description, venue_name, address, city, postal_code,
        country_code, starts_at, ends_at, time_zone, online_url, deleted_at ON events
      FOR EACH ROW EXECUTE FUNCTION eps_sync_event_search_document()
    `);
    await queryRunner.query(`
      INSERT INTO event_search_documents (event_id, document)
      SELECT e.id, eps_event_search_document(e) FROM events AS e WHERE e.deleted_at IS NULL
      ON CONFLICT (event_id) DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TRIGGER sync_event_search_document ON events');
    await queryRunner.query('DROP FUNCTION eps_sync_event_search_document()');
    await queryRunner.query('DROP FUNCTION eps_event_search_document(events)');
    await queryRunner.query('DROP TABLE event_search_documents');
  }
}
