import type { TourPoint } from '../layout';

export interface TourProgressInterface {
  position: TourPoint;
  yaw: number;
  route: (TourPoint & { label: string })[];
  nextLabel: string;
  turn: number;
  remaining: number;
  arrived: boolean;
  guided: boolean;
}
