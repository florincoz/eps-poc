import { ValidationPipe, type INestApplication } from '@nestjs/common';

export function configureHttpApi(
  app: INestApplication,
  originsVariable: string,
  frontendPort: number,
): void {
  const origins =
    process.env[originsVariable]?.trim() ||
    `http://localhost:${frontendPort},http://127.0.0.1:${frontendPort}`;
  app.enableCors({ origin: origins.split(',').map((origin) => origin.trim()) });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      validationError: { target: false, value: false },
    }),
  );
}
