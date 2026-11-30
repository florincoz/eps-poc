export interface SignInRequestInterface {
  reason?: string;
  initialMode?: 'sign-in' | 'register';
  eventId?: string;
  eventName?: string;
  onSignedIn?: () => void;
}
