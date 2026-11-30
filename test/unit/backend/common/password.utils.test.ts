import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../../../libs/common/src/authentication/password.utils';

describe('password hashing', () => {
  it('hashes with a random salt and verifies the right password only', async () => {
    const first = await hashPassword('correct horse battery staple');
    const second = await hashPassword('correct horse battery staple');
    expect(first).toMatch(/^pbkdf2_sha256\$210000\$[\w-]+\$[\w-]+$/);
    expect(first).not.toBe(second);
    await expect(verifyPassword('correct horse battery staple', first)).resolves.toBe(true);
    await expect(verifyPassword('wrong password', first)).resolves.toBe(false);
  });

  it('fails closed for missing or malformed hashes', async () => {
    await expect(verifyPassword('anything')).resolves.toBe(false);
    await expect(verifyPassword('anything', 'md5$1$salt$abc')).resolves.toBe(false);
    await expect(verifyPassword('anything', 'pbkdf2_sha256$10$salt$abc')).resolves.toBe(false);
  });
});
