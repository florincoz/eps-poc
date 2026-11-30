export interface BearerSessionSettingsInterface {
  secretVariable: string;
  issuer: string;
  audience: string;
  expiresIn: number;
}
