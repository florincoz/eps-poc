import { createPrivateKey, createPublicKey, randomUUID, sign } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { openVenuePackage, readTicketData, validTicketCode } from '../libs/common/src/ticket-credentials/ticket-crypto.ts';

export class VenueGateStore {
  constructor(file, keys, issuerKey) {
    this.database = new DatabaseSync(file);
    this.privateKey = createPrivateKey({ key: Buffer.from(keys.privateKey, 'base64url'), format: 'der', type: 'pkcs8' });
    this.issuerKey = createPublicKey({ key: Buffer.from(issuerKey, 'base64url'), format: 'der', type: 'spki' });
    if (this.issuerKey.asymmetricKeyType !== 'ed25519') throw new Error('The issuer key must be Ed25519');
    this.database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS rosters (
        eventId TEXT PRIMARY KEY, eventName TEXT NOT NULL, revision INTEGER NOT NULL,
        frozenAt INTEGER, validUntil INTEGER NOT NULL, syncedThrough INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS credentials (
        eventId TEXT NOT NULL, ticketId TEXT NOT NULL, version INTEGER NOT NULL, seed TEXT NOT NULL,
        PRIMARY KEY(eventId, ticketId)
      );
      CREATE TABLE IF NOT EXISTS scans (
        id TEXT PRIMARY KEY, eventId TEXT NOT NULL, ticketId TEXT NOT NULL, version INTEGER NOT NULL,
        sequence INTEGER NOT NULL, lane TEXT NOT NULL, scannedAt INTEGER NOT NULL,
        UNIQUE(eventId, ticketId), UNIQUE(eventId, sequence)
      );
    `);
  }

  close() { this.database.close(); }

  events() {
    return this.database.prepare('SELECT eventId, eventName, revision, frozenAt, validUntil FROM rosters ORDER BY eventName').all();
  }

  importPackage(envelope) {
    const roster = readTicketData(openVenuePackage(envelope.manifest, this.privateKey), this.issuerKey);
    if (roster?.kind !== 'venue-roster' || !Array.isArray(roster.tickets) || !Number.isInteger(roster.revision)
      || !Number.isInteger(roster.baseRevision) || roster.baseRevision < 0 || roster.revision < roster.baseRevision) {
      throw new Error('Invalid venue roster');
    }
    return this.transaction(() => {
      const current = this.database.prepare('SELECT * FROM rosters WHERE eventId = ?').get(roster.eventId);
      if (current && (roster.revision < current.revision || (current.frozenAt !== null && roster.frozenAt !== current.frozenAt))) {
        throw new Error('An older or unfinalized roster cannot overwrite this event');
      }
      if (roster.baseRevision !== 0 && current?.revision !== roster.baseRevision) {
        throw new Error('Load the missing roster revision or a full roster first');
      }
      if (roster.baseRevision === 0) this.database.prepare('DELETE FROM credentials WHERE eventId = ?').run(roster.eventId);
      const save = this.database.prepare(`INSERT INTO credentials (eventId, ticketId, version, seed) VALUES (?, ?, ?, ?)
        ON CONFLICT(eventId, ticketId) DO UPDATE SET version = excluded.version, seed = excluded.seed`);
      for (const ticket of roster.tickets) save.run(roster.eventId, ticket.ticketId, ticket.version, ticket.seed);
      this.database.prepare(`INSERT INTO rosters (eventId, eventName, revision, frozenAt, validUntil) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(eventId) DO UPDATE SET eventName = excluded.eventName, revision = excluded.revision,
          frozenAt = excluded.frozenAt, validUntil = excluded.validUntil`)
        .run(roster.eventId, roster.eventName, roster.revision, roster.frozenAt, roster.validUntil);
      return { eventId: roster.eventId, eventName: roster.eventName, revision: roster.revision, frozen: roster.frozenAt !== null };
    });
  }

  scan(eventId, code, lane, now = Date.now()) {
    if (typeof eventId !== 'string' || typeof code !== 'string' || code.length > 2048 || typeof lane !== 'string' || !/^[\w.-]{1,32}$/.test(lane)) {
      return { status: 'invalid' };
    }
    const parts = code.trim().split('.');
    if (parts.length !== 3) return { status: 'invalid' };
    const [payload, signature, otp] = parts;
    let ticket;
    try { ticket = readTicketData({ payload, signature }, this.issuerKey); }
    catch { return { status: 'invalid' }; }
    if (ticket?.kind !== 'ticket' || ticket.eventId !== eventId || !Number.isSafeInteger(ticket.expiresAt)
      || ticket.expiresAt < now || typeof ticket.ticketId !== 'string' || !Number.isInteger(ticket.version)) return { status: 'invalid' };
    return this.transaction(() => {
      const roster = this.database.prepare('SELECT frozenAt, validUntil FROM rosters WHERE eventId = ?').get(eventId);
      if (!roster || roster.frozenAt === null || roster.frozenAt - 30_000 > now || roster.validUntil < now) return { status: 'roster-unavailable' };
      const admission = this.database.prepare('SELECT version, seed FROM credentials WHERE eventId = ? AND ticketId = ?').get(eventId, ticket.ticketId);
      if (!admission || ticket.version !== admission.version || !validTicketCode(admission.seed, otp, now)) return { status: 'invalid' };
      const [{ sequence }] = this.database.prepare('SELECT COALESCE(max(sequence), 0) + 1 AS sequence FROM scans WHERE eventId = ?').all(eventId);
      const id = randomUUID();
      const result = this.database.prepare(`INSERT OR IGNORE INTO scans (id, eventId, ticketId, version, sequence, lane, scannedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, eventId, ticket.ticketId, ticket.version, sequence, lane, now);
      return result.changes === 1 ? { status: 'admitted', id, sequence } : { status: 'already-admitted' };
    });
  }

  exportScans(eventId, after) {
    const roster = this.database.prepare('SELECT syncedThrough FROM rosters WHERE eventId = ?').get(eventId);
    if (!roster) throw new Error('Event roster is missing');
    const scans = this.database.prepare(`SELECT id, ticketId, version, sequence, lane, scannedAt FROM scans
      WHERE eventId = ? AND sequence > ? ORDER BY sequence LIMIT 250`).all(eventId, after ?? roster.syncedThrough);
    const bytes = Buffer.from(JSON.stringify({ eventId, scans }));
    return { count: scans.length, through: scans.at(-1)?.sequence ?? after ?? roster.syncedThrough,
      batch: { payload: bytes.toString('base64url'), signature: sign('sha256', bytes, this.privateKey).toString('base64url') } };
  }

  acknowledge(eventId, through) {
    this.database.prepare('UPDATE rosters SET syncedThrough = max(syncedThrough, ?) WHERE eventId = ?').run(through, eventId);
  }

  transaction(work) {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }
}
