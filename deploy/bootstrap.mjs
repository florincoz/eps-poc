import { generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import { link, readFile, rename, rm, writeFile } from 'node:fs/promises';
import dataSourceModule from '../dist/libs/eps-db/eps-data-source.js';
import { showcaseAccounts, showcaseExists, seedShowcase } from './seed-showcase.mjs';

const database = dataSourceModule.default;
const secretsPath = '/run/eps-seed/generated.json';

async function loadSecrets() {
  try {
    return JSON.parse(await readFile(secretsPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const { privateKey } = generateKeyPairSync('ed25519');
  const generated = {
    passwords: Object.fromEntries(showcaseAccounts.map(({ role }) => [role, randomBytes(24).toString('base64url')])),
    customerSession: randomBytes(32).toString('base64'),
    dashboardSession: randomBytes(32).toString('base64'),
    officeSession: randomBytes(32).toString('base64'),
    ticketSigningKey: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64url'),
    ticketTotpSecret: randomBytes(32).toString('base64url'),
  };
  const temporary = `${secretsPath}.${randomUUID()}`;
  await writeFile(temporary, JSON.stringify(generated), { mode: 0o600 });
  try {
    await link(temporary, secretsPath);
    return generated;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return JSON.parse(await readFile(secretsPath, 'utf8'));
  } finally {
    await rm(temporary);
  }
}

async function writeRuntimeEnv(directory, values) {
  const path = `/run/eps-${directory}/runtime.env`;
  const temporary = `${path}.${randomUUID()}`;
  const content = Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join('');
  await writeFile(temporary, content, { mode: 0o444 });
  await rename(temporary, path);
}

async function bootstrap() {
  const secrets = await loadSecrets();
  const ticketCredentials = {
    TICKET_SIGNING_PRIVATE_KEY: secrets.ticketSigningKey,
    TICKET_TOTP_SECRET: secrets.ticketTotpSecret,
  };
  await Promise.all([
    writeRuntimeEnv('customer', { API_SESSION_SECRET: secrets.customerSession, ...ticketCredentials }),
    writeRuntimeEnv('dashboard', { DASHBOARD_SESSION_SECRET: secrets.dashboardSession }),
    writeRuntimeEnv('office', { OFFICE_SESSION_SECRET: secrets.officeSession, ...ticketCredentials }),
  ]);

  const lock = database.createQueryRunner();
  await lock.connect();
  try {
    await lock.query('SELECT pg_advisory_lock(718143, 3)');
    const migrations = await database.runMigrations({ transaction: 'each' });
    console.log(`Applied ${migrations.length} database migration(s).`);
    if (process.env.SHOWCASE_SEED === '1') {
      console.log(await seedShowcase(database, secrets.passwords));
    }
  } finally {
    try {
      await lock.query('SELECT pg_advisory_unlock(718143, 3)');
    } finally {
      await lock.release();
    }
  }
}

const command = process.argv[2] ?? 'start';
try {
  await database.initialize();
  if (command === 'credentials') {
    if (!await showcaseExists(database)) throw new Error('The showcase seed has not been applied to this database.');
    const { passwords } = JSON.parse(await readFile(secretsPath, 'utf8'));
    for (const { role, email } of showcaseAccounts) {
      console.log(`${role.padEnd(10)} ${email.padEnd(25)} ${passwords[role]}`);
    }
  } else if (command === 'start') {
    await bootstrap();
  } else {
    throw new Error(`Unknown bootstrap command "${command}". Use start or credentials.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  if (database.isInitialized) await database.destroy();
}
