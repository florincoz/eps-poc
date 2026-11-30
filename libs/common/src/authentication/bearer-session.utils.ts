import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import jwt from 'jsonwebtoken';
import type { BearerSessionSettingsInterface } from './interfaces/bearer-session-settings.interface';
import type { SessionAccountInterface } from './interfaces/session-account.interface';

export function requireSessionSecret(variableName: string): Buffer {
  const configured = process.env[variableName]?.trim() ?? '';
  const secret = Buffer.from(configured, 'base64');
  if (secret.length < 32 || secret.toString('base64') !== configured) {
    throw new ServiceUnavailableException('Account authentication is unavailable');
  }
  return secret;
}

export function issueBearerSession(
  account: SessionAccountInterface,
  settings: BearerSessionSettingsInterface,
) {
  const { expiresIn, issuer, audience } = settings;
  const accessToken = jwt.sign(
    { version: account.sessionVersion },
    requireSessionSecret(settings.secretVariable),
    { algorithm: 'HS256', issuer, subject: account.id, audience, expiresIn },
  );
  return { accessToken, tokenType: 'Bearer', expiresIn };
}

export async function authenticateBearerSession(
  authorization: string | undefined,
  settings: BearerSessionSettingsInterface,
  loadActiveAccount: (id: string) => Promise<SessionAccountInterface | null>,
): Promise<SessionAccountInterface> {
  const token = /^Bearer ([\w.-]+)$/i.exec(authorization ?? '')?.[1];
  if (!token) {
    throw new UnauthorizedException('Sign in to continue');
  }
  const secret = requireSessionSecret(settings.secretVariable);
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      audience: settings.audience,
      issuer: settings.issuer,
    });
  } catch {
    throw new UnauthorizedException('Invalid or expired session');
  }
  if (
    typeof payload === 'string' ||
    typeof payload.sub !== 'string' ||
    !isUUID(payload.sub) ||
    typeof payload.exp !== 'number' ||
    !Number.isSafeInteger(payload.version) ||
    payload.version < 1
  ) {
    throw new UnauthorizedException('Invalid or expired session');
  }

  const account = await loadActiveAccount(payload.sub);
  if (!account || account.sessionVersion !== payload.version) {
    throw new UnauthorizedException('Invalid or expired session');
  }
  return account;
}
