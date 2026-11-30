import { createOpenAI } from '@ai-sdk/openai';

export function createOpenAiProvider() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set');
  }
  return createOpenAI({ apiKey });
}
