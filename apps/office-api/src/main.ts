import { configureHttpApi } from '@eps-nibiru/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureHttpApi(app, 'OFFICE_CORS_ORIGINS', 5175);
  await app.listen(Number(process.env.PORT ?? 3002));
}

void bootstrap();
