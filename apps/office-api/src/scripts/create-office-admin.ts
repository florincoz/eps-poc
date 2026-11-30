import { hashPassword, isDatabaseError } from '@eps-nibiru/common';
import { RoleRepository, UserRepository } from '@eps-nibiru/eps-db';
import { NestFactory } from '@nestjs/core';
import { isEmail } from 'class-validator';
import { AppModule } from '../app.module';

async function createOfficeAdmin(): Promise<void> {
  const email = process.env.OFFICE_ADMIN_EMAIL?.trim() ?? '';
  const password = process.env.OFFICE_ADMIN_PASSWORD ?? '';
  const displayName = process.env.OFFICE_ADMIN_DISPLAY_NAME?.trim() || 'Office administrator';
  if (
    !isEmail(email) ||
    email.length > 320 ||
    password.length < 12 ||
    password.length > 128 ||
    displayName.length > 200
  ) {
    console.error('Set OFFICE_ADMIN_EMAIL and an OFFICE_ADMIN_PASSWORD of 12 to 128 characters.');
    process.exitCode = 1;
    return;
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const role = await app.get(RoleRepository).findByCode('office-admin');
    if (!role) {
      console.error('Apply the database migrations before creating an office administrator.');
      process.exitCode = 1;
      return;
    }
    const passwordHash = await hashPassword(password);
    await app.get(UserRepository).create({ email, displayName, passwordHash }, role.id);
    console.log('Office administrator created.');
  } finally {
    await app.close();
  }
}

createOfficeAdmin().catch((error: unknown) => {
  console.error(
    isDatabaseError(error, '23505')
      ? 'An office account already uses that email address.'
      : 'Could not create the office administrator. Check the database connection and migrations.',
  );
  process.exitCode = 1;
});
