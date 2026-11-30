export interface OpenAiInferenceOptionsInterface {
  model?: string;
  system?: string;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
  maxRetries?: number;
}
