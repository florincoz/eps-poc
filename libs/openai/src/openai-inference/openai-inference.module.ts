import { Module } from '@nestjs/common';
import { OpenAiInferenceService } from './openai-inference.service';

@Module({
  providers: [OpenAiInferenceService],
  exports: [OpenAiInferenceService],
})
export class OpenAiInferenceModule {}
