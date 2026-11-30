export interface EventPageRequestInterface {
  query?: string;
  limit: number;
  offset: number;
  signal?: AbortSignal;
}
