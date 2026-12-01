import { ValidationPipe, type INestApplication } from '@nestjs/common';

export function configureHttpApi(
  app: INestApplication,
  originsVariable: string,
  frontendPort: number,
): void {
  if (process.env.HTTP_TRUST_PROXY === '1') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }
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
