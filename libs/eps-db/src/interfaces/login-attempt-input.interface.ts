export interface LoginAttemptInputInterface {
  email: string;
  succeeded: boolean;
  ipAddress?: string | null;
}
