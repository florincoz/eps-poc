import type { SessionAccountInterface } from '@eps-nibiru/common';
import type { Request } from 'express';

export interface AuthenticatedRequestInterface extends Request {
  officeUser?: SessionAccountInterface;
}
