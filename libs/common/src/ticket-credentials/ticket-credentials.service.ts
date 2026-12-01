import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { signTicketData, ticketSeed } from './ticket-crypto';

@Injectable()
export class TicketCredentialsService {
  private signingKey?: KeyObject;
  private secret?: Buffer;

  issue(ticketId: string, eventId: string, version: number, expiresAt: number) {
    return {
      credential: this.sign({ kind: 'ticket', ticketId, eventId, version, expiresAt }),
      seed: this.seed(ticketId, version),
    };
  }

  sign(data: unknown) {
    return signTicketData(data, this.getSigningKey());
  }

  publicKey(): string {
    return createPublicKey(this.getSigningKey()).export({ format: 'der', type: 'spki' }).toString('base64url');
  }

  seed(ticketId: string, version: number): string {
    const value = this.secret ?? Buffer.from(process.env.TICKET_TOTP_SECRET ?? '', 'base64url');
    if (value.length < 32) throw new ServiceUnavailableException('Ticket credential secrets are unavailable');
    this.secret = value;
    return ticketSeed(value, ticketId, version);
  }

  private getSigningKey(): KeyObject {
    if (!this.signingKey) {
      try {
        const key = createPrivateKey({
          key: Buffer.from(process.env.TICKET_SIGNING_PRIVATE_KEY ?? '', 'base64url'), format: 'der', type: 'pkcs8',
        });
        if (key.asymmetricKeyType !== 'ed25519') throw new Error('Expected Ed25519');
        this.signingKey = key;
      } catch {
        throw new ServiceUnavailableException('Ticket credential signing is unavailable');
      }
    }
    return this.signingKey;
  }
}
