import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';

@Module({ imports: [OpenAiModule] })
export class AppModule {}
