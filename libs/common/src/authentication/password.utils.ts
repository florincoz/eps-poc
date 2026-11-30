import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivePassword = promisify(pbkdf2);
const passwordIterations = 210_000;
const hashLength = 32;

// Run the same derivation when an email has no active account.
const dummyHash = `pbkdf2_sha256$${passwordIterations}$unused-login-salt$${Buffer.alloc(hashLength).toString('base64url')}`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('base64url');
  const hash = await derivePassword(password, salt, passwordIterations, hashLength, 'sha256');
  return `pbkdf2_sha256$${passwordIterations}$${salt}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password: string, hash?: string): Promise<boolean> {
  const [algorithm, rawIterations, salt, encoded] = (hash ?? dummyHash).split('$');
  const iterations = Number(rawIterations);
  const expected = Buffer.from(encoded ?? '', 'base64url');
  if (
    algorithm !== 'pbkdf2_sha256' ||
    !salt ||
    expected.length !== hashLength ||
    !Number.isSafeInteger(iterations) ||
    iterations < 100_000 ||
    iterations > 1_000_000
  ) {
    return false;
  }
  const actual = await derivePassword(password, salt, iterations, hashLength, 'sha256');
  return hash !== undefined && timingSafeEqual(expected, actual);
}
