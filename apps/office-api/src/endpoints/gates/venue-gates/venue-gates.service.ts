import { verify } from 'node:crypto';
import { coordinatorPublicKey, sealVenuePackage, TicketCredentialsService } from '@eps-nibiru/common';
import { EventGatesRepository, type VenueScanInterface } from '@eps-nibiru/eps-db';
import { BadRequestException, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { ProvisionVenueDto } from '../dtos/provision-venue.dto';
import type { SyncGateScansDto } from '../dtos/sync-gate-scans.dto';

@Injectable()
export class VenueGatesService {
  constructor(private readonly gates: EventGatesRepository, private readonly credentials: TicketCredentialsService) {}

  async provision(eventId: string, input: ProvisionVenueDto) {
    let key;
    try { key = coordinatorPublicKey(input.coordinatorKey); }
    catch { throw new BadRequestException('Enter the venue coordinator RSA public key'); }
    const issuerKey = this.credentials.publicKey();
    this.credentials.seed(eventId, 0);
    const { tickets, ...snapshot } = await this.gates.snapshot(eventId, input.coordinatorKey, input.sinceRevision ?? 0, input.finalize ?? false);
    const signed = this.credentials.sign({
      ...snapshot, tickets: tickets.map((ticket) => ({ ...ticket, seed: this.credentials.seed(ticket.ticketId, ticket.version) })),
    });
    return { issuerKey, revision: snapshot.revision, frozen: snapshot.frozenAt !== null, manifest: sealVenuePackage(signed, key) };
  }

  async sync(eventId: string, input: SyncGateScansDto) {
    const key = coordinatorPublicKey(await this.gates.coordinator(eventId));
    const bytes = Buffer.from(input.payload, 'base64url');
    if (!verify('sha256', bytes, key, Buffer.from(input.signature, 'base64url'))) throw new BadRequestException('Invalid venue signature');
    let batch: { eventId: string; scans: VenueScanInterface[] };
    try { batch = JSON.parse(bytes.toString('utf8')); }
    catch { throw new BadRequestException('Invalid scan batch'); }
    if (batch?.eventId !== eventId || !Array.isArray(batch.scans) || batch.scans.length > 250 || batch.scans.some((scan) =>
      !scan || !isUUID(scan.id, '4') || !isUUID(scan.ticketId) || !Number.isInteger(scan.version) || scan.version < 1
      || !Number.isInteger(scan.sequence) || scan.sequence < 1 || !Number.isSafeInteger(scan.scannedAt)
      || typeof scan.lane !== 'string' || !/^[\w.-]{1,32}$/.test(scan.lane))) {
      throw new BadRequestException('Invalid scan batch');
    }
    return this.gates.sync(eventId, batch.scans);
  }
}
