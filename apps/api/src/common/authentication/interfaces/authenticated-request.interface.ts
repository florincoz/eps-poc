import type { Request } from 'express';
import type { SessionAccountInterface } from '@eps-nibiru/common';

export interface AuthenticatedRequestInterface extends Request {
  customer?: SessionAccountInterface;
}
