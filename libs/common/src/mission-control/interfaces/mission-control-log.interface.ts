export interface MissionControlLogInterface {
  id: number;
  second: number;
  level: 'incident' | 'recovery' | 'system';
  source: string;
  message: string;
}
