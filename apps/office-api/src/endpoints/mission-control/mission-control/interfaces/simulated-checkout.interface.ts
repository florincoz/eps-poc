export interface SimulatedCheckoutInterface {
  id: number;
  quantity: number;
  expiresAt: number;
  dueAt: number;
  state: 'holding' | 'authorizing' | 'reconciling';
  provider?: 'primary' | 'backup';
  outcome?: 'succeeded' | 'failed';
}
