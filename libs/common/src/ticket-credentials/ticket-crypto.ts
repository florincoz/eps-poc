import {
  constants, createCipheriv, createDecipheriv, createHmac, createPublicKey, privateDecrypt, publicEncrypt,
  randomBytes, sign, timingSafeEqual, verify, type KeyObject,
} from 'node:crypto';
import type { SignedTicketDataInterface } from './interfaces/signed-ticket-data.interface';
import type { VenuePackageInterface } from './interfaces/venue-package.interface';

export const ticketStepMilliseconds = 30_000;

export function signTicketData(data: unknown, key: KeyObject): SignedTicketDataInterface {
  const bytes = Buffer.from(JSON.stringify(data));
  return { payload: bytes.toString('base64url'), signature: sign(null, bytes, key).toString('base64url') };
}

export function readTicketData(envelope: SignedTicketDataInterface, key: KeyObject): unknown {
  const bytes = Buffer.from(envelope.payload, 'base64url');
  if (!verify(null, bytes, key, Buffer.from(envelope.signature, 'base64url'))) throw new Error('Invalid ticket signature');
  return JSON.parse(bytes.toString('utf8'));
}

export function ticketSeed(secret: Buffer, ticketId: string, version: number): string {
  return createHmac('sha256', secret).update(`eps-ticket-v1:${ticketId}:${version}`).digest('base64url');
}

export function ticketCode(seed: string, timestamp: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(timestamp / ticketStepMilliseconds)));
  const hash = createHmac('sha256', Buffer.from(seed, 'base64url')).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 100_000_000).padStart(8, '0');
}

export function validTicketCode(seed: string, code: string, now: number): boolean {
  if (!/^\d{8}$/.test(code)) return false;
  const received = Buffer.from(code);
  return [now, now - ticketStepMilliseconds].some((time) => timingSafeEqual(received, Buffer.from(ticketCode(seed, time))));
}

export function coordinatorPublicKey(encoded: string): KeyObject {
  const key = createPublicKey({ key: Buffer.from(encoded, 'base64url'), format: 'der', type: 'spki' });
  const bits = key.asymmetricKeyDetails?.modulusLength ?? 0;
  if (key.asymmetricKeyType !== 'rsa' || bits < 2048 || bits > 4096) throw new Error('Expected an RSA public key');
  return key;
}

export function sealVenuePackage(data: SignedTicketDataInterface, key: KeyObject): VenuePackageInterface {
  const secret = randomBytes(32);
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret, nonce);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  const encryptedKey = publicEncrypt({ key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, secret);
  return { key: encryptedKey.toString('base64url'), nonce: nonce.toString('base64url'),
    tag: cipher.getAuthTag().toString('base64url'), ciphertext: ciphertext.toString('base64url') };
}

export function openVenuePackage(data: VenuePackageInterface, key: KeyObject): SignedTicketDataInterface {
  const secret = privateDecrypt({ key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(data.key, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', secret, Buffer.from(data.nonce, 'base64url'));
  decipher.setAuthTag(Buffer.from(data.tag, 'base64url'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data.ciphertext, 'base64url')), decipher.final()]).toString('utf8'));
}
