import { configureHttpApi } from '@eps-nibiru/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configureHttpApi(app, 'API_CORS_ORIGINS', 5173);
  await app.listen(Number(process.env.PORT ?? 3000));
}

void bootstrap();
