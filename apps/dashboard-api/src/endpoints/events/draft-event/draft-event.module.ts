import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';
import { DraftEventService } from './draft-event.service';

@Module({
  imports: [OpenAiModule],
  providers: [DraftEventService],
  exports: [DraftEventService],
})
export class DraftEventModule {}
