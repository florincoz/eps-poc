import { Injectable } from '@nestjs/common';
import { generateText } from 'ai';
import { createOpenAiProvider } from '../openai-provider';
import type { OpenAiInferenceOptionsInterface } from './interfaces/openai-inference-options.interface';

@Injectable()
export class OpenAiInferenceService {
  async generateText(
    prompt: string,
    options: OpenAiInferenceOptionsInterface = {},
  ): Promise<string> {
    const defaultModel =
      process.env.OPENAI_INFERENCE_MODEL?.trim() || 'gpt-4.1-mini';
    const { text } = await generateText({
      model: createOpenAiProvider().responses(options.model ?? defaultModel),
      prompt,
      system: options.system,
      maxOutputTokens: options.maxOutputTokens,
      abortSignal: options.abortSignal,
      maxRetries: options.maxRetries,
      providerOptions: { openai: { store: false } },
    });
    return text;
  }
}
